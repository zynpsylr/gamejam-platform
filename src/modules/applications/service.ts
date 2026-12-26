import "server-only";
import { db, type DbTx } from "@/lib/db";
import { type Actor, requireEventRole } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { OPTIONAL_APPLICATION_KEYS } from "@/config/application-fields";
import { applicationEmailSchema, applicationSchema, studentReviewSchema, resultSchema } from "./schemas";
import { applicationUrl, assertAllowedEmail, createTrackingLink, isApplicationOpen, loadApplicationAccess, publicApplicationEvent, startApplicationSession } from "./access";
import { consumeRateLimit } from "@/lib/rate-limit";
import { stageTranscript, discardStagedTranscript, readPrivateFile } from "@/lib/storage";
import { enqueueEmail } from "@/modules/notifications/service";
import { writeAudit } from "@/modules/audit/service";
import { createInvitation } from "@/modules/admissions/service";
import { countHeldSeats } from "@/modules/admissions/queries";

const nullable = (v: string) => v || null;
async function lockEvent(tx: DbTx, eventId: string) { await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`; }
const ALREADY_APPLIED = "Bu e-posta adresiyle bu etkinliğe zaten başvuru yapılmış. Başvuruna, sana gönderdiğimiz e-postadaki takip bağlantısıyla dönebilirsin.";

/**
 * Başvuruyu kaydeder. Ayrı bir e-posta doğrulama adımı yoktur; kontroller gönderim sırasında burada yapılır:
 * izinli üniversite alanı, e-posta ile öğrenci numarası uyumu, mükerrer başvuru, transkript dosyası ve hız sınırı.
 * Başvuran kendi tarayıcısında oturum kazanır, e-postasına da kişisel takip bağlantısı gider.
 * Var olan bir başvuru yalnızca oturumla (sessionToken) güncellenir; e-posta adresini yazmak kimseye başvuruyu açmaz.
 */
export async function submitApplication(slug: string, sessionToken: string | undefined, raw: unknown, transcript?: File, clientIp?: string) {
  const event = await publicApplicationEvent(slug);
  const input = applicationSchema.parse(raw);
  const parsedEmail = applicationEmailSchema.safeParse((raw as { email?: unknown } | null)?.email);
  if (!parsedEmail.success) throw new ValidationError("Üniversite e-posta adresini kontrol et.", { email: [parsedEmail.error.issues[0].message] });
  const email = parsedEmail.data;
  if (!isApplicationOpen(event)) throw new ConflictError("Başvuru dönemi kapalı; yeni başvuru veya güncelleme yapılamaz.");
  const session = await loadApplicationAccess(event.id, sessionToken);
  if (session?.email !== email) {
    assertAllowedEmail(event, email);
    await consumeRateLimit("application-submit", event.id + ":" + email, { max: 10 });
    // Kampüs ağında çok sayıda öğrenci aynı IP'yi paylaşabilir; sınır yalnızca toplu sahte gönderimi durdurur.
    if (clientIp) await consumeRateLimit("application-submit-ip", event.id + ":" + clientIp, { max: 60 });
  }
  const staged = transcript?.size ? await stageTranscript(transcript) : null;
  try {
    return await db.$transaction(async tx => {
      await lockEvent(tx, event.id);
      const currentEvent = await publicApplicationEvent(slug, tx);
      if (!isApplicationOpen(currentEvent)) throw new ConflictError("Başvuru dönemi sona erdi.");
      const access = await loadApplicationAccess(event.id, sessionToken, tx);
      const numericEmail = email.split("@")[0];
      if (/^\d+$/.test(numericEmail) && numericEmail !== input.studentNumber) throw new ValidationError("Öğrenci numaran, e-posta adresindeki numarayla eşleşmeli.", { studentNumber: ["E-posta adresindeki öğrenci numarasını kullanın."] });
      const faculty = await tx.faculty.findFirst({ where: { id: input.facultyId, isActive: true } });
      if (!faculty) throw new ValidationError("Aktif bir fakülte veya yüksekokul seçin.");
      const department = input.departmentId ? await tx.department.findFirst({ where: { id: input.departmentId, facultyId: faculty.id, isActive: true } }) : null;
      if (input.departmentId && !department) throw new ValidationError("Bölüm, seçilen fakülte veya yüksekokula ait olmalı.", { departmentId: ["Bu fakülteye ait bir bölüm seçin."] });
      const previous = access ? await tx.application.findUnique({ where: { eventId_email: { eventId: event.id, email: access.email } } }) : null;
      if (previous && previous.email !== email && previous.emailVerifiedAt) throw new ValidationError("Onaylanmış e-posta adresi değiştirilemez.", { email: ["Bu adres değiştirilemez."] });
      if (previous?.email !== email && await tx.application.findUnique({ where: { eventId_email: { eventId: event.id, email } }, select: { id: true } })) throw new ConflictError(ALREADY_APPLIED);
      if (previous ? previous.version !== input.version : input.version !== 0) throw new ConflictError("Başvurunuz başka bir işlemle değişti. Sayfayı yenileyin.");
      if (!previous && !staged) throw new ValidationError("En fazla 10 MB boyutunda PDF transkript yükleyin.", { transcript: ["Transkript zorunludur."] });
      if (previous?.resultPublishedAt) throw new ConflictError("Sonucu yayınlanan başvuru değiştirilemez.");
      const fieldErrors: Record<string, string[]> = {};
      const values = { github: input.github, portfolio: input.portfolio, hasGameExperience: input.hasGameExperience, technologies: input.technologies, motivation: input.motivation };
      for (const key of OPTIONAL_APPLICATION_KEYS) {
        const field = currentEvent.applicationFields.find(f => f.key === key);
        if (!field) Object.assign(values, { [key]: previous?.[key] ?? null });
        else if (field.required && (values[key] === null || values[key] === "")) fieldErrors[key] = ["Bu alan zorunludur."];
      }
      const customFields = currentEvent.applicationFields.filter(f => !(OPTIONAL_APPLICATION_KEYS as readonly string[]).includes(f.key));
      if (Object.keys(input.answers).some(key => !customFields.some(f => f.key === key))) throw new ValidationError("Başvuru formunda tanımlı olmayan bir alan gönderildi.");
      for (const field of customFields) {
        const value = input.answers[field.key] ?? "";
        if (field.required && !value) fieldErrors["custom_" + field.key] = ["Bu alan zorunludur."];
        if (value && field.type === "SELECT" && !field.options.includes(value)) fieldErrors["custom_" + field.key] = ["Geçerli bir seçenek seçin."];
        if (value && field.type === "BOOLEAN" && !["yes", "no"].includes(value)) fieldErrors["custom_" + field.key] = ["Evet veya hayır seçin."];
        if (value && field.type === "NUMBER" && (!/^-?\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(Number(value)))) fieldErrors["custom_" + field.key] = ["Geçerli bir sayı girin."];
      }
      if (Object.keys(fieldErrors).length) throw new ValidationError("Zorunlu ve dinamik alanları kontrol edin.", fieldErrors);
      const data = { fullName: input.fullName, studentNumber: input.studentNumber, phone: input.phone, facultyId: faculty.id, departmentId: department?.id ?? null, departmentName: department?.name ?? input.departmentName, grade: input.grade, gpa: input.gpa, category: input.category,
        github: nullable(values.github ?? ""), portfolio: nullable(values.portfolio ?? ""), hasGameExperience: values.hasGameExperience, technologies: nullable(values.technologies ?? ""), motivation: nullable(values.motivation ?? "") };
      const identityChanged = previous && (staged || previous.fullName !== data.fullName || previous.studentNumber !== data.studentNumber || previous.facultyId !== data.facultyId || previous.departmentName !== data.departmentName || previous.grade !== data.grade);
      const application = previous
        ? await tx.application.update({ where: { id: previous.id, version: input.version }, data: { ...data, email, version: { increment: 1 }, ...(identityChanged ? { studentStatus: "PENDING" as const, studentReviewNote: null, studentReviewedById: null, studentReviewedAt: null } : {}) } })
        : await tx.application.create({ data: { ...data, eventId: event.id, email } });
      // Yanlış yazılan adres düzeltildiyse eski adresin bağlantısı ve oturumu kapanır.
      if (previous && previous.email !== email) await tx.applicationAccess.deleteMany({ where: { eventId: event.id, email: previous.email } });
      const newSession = previous?.email === email ? null : await startApplicationSession(tx, event.id, email);
      if (staged) await tx.storedFile.create({ data: { ...staged, applicationId: application.id } });
      for (const field of customFields) await tx.applicationAnswer.upsert({ where: { applicationId_fieldId: { applicationId: application.id, fieldId: field.id } }, create: { applicationId: application.id, fieldId: field.id, labelSnapshot: field.label, value: input.answers[field.key] ?? "" }, update: { labelSnapshot: field.label, value: input.answers[field.key] ?? "" } });
      await writeAudit(tx, { actorId: null, eventId: event.id, action: previous ? "application.updated" : "application.submitted", entityType: "Application", entityId: application.id, metadata: { version: application.version, transcriptReplaced: !!staged, ...(previous && previous.email !== email ? { emailCorrected: true } : {}) } });
      const saved = "Başvuru bilgilerin kaydedildi. Öğrencilik durumun organizasyon ekibi tarafından kontrol edilecek.\n";
      await enqueueEmail(tx, {
        dedupeKey: "application:" + application.id + ":v" + application.version, to: email, subject: event.name + (previous ? " · Başvurun güncellendi" : " · Başvurun alındı"),
        text: saved + "Başvurunu görmek, düzenlemek ve sonucunu takip etmek için sana özel bağlantı (30 gün geçerli, kimseyle paylaşma):\n" + await createTrackingLink(tx, event, email) + "\n\nBu başvuruyu sen yapmadıysan bağlantıyı açıp bilgileri kontrol et ve organizasyon ekibine haber ver.",
        inAppText: saved + "Başvuru ve takip: " + applicationUrl(slug),
      });
      return { id: application.id, version: application.version, session: newSession };
    });
  } catch (error) {
    if (staged) await discardStagedTranscript(staged.storageKey);
    if (isUniqueViolation(error)) throw new ConflictError("Aynı etkinlikte bu öğrenci numarası veya e-posta ile ikinci başvuru yapılamaz.");
    throw error;
  }
}
export async function reviewStudentStatus(actor: Actor, eventId: string, applicationId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = studentReviewSchema.parse(raw);
  await db.$transaction(async tx => {
    await lockEvent(tx, eventId);
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
    const application = await tx.application.findFirst({ where: { id: applicationId, eventId } });
    if (!application) throw new NotFoundError();
    const changed = await tx.application.updateMany({ where: { id: applicationId, eventId, version: input.version, resultPublishedAt: null }, data: { studentStatus: input.status, studentReviewNote: input.note || null, studentReviewedAt: new Date(), studentReviewedById: actor.id, version: { increment: 1 }, status: "UNDER_REVIEW" } });
    if (!changed.count) throw new ConflictError("Başvuru değişmiş veya sonucu yayınlanmış; sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "application.student_reviewed", entityType: "Application", entityId: applicationId, metadata: { from: application.studentStatus, to: input.status } });
  });
}
export async function publishApplicationResult(actor: Actor, eventId: string, applicationId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = resultSchema.parse(raw);
  await db.$transaction(async tx => {
    await lockEvent(tx, eventId);
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, include: { settings: true, applicationSettings: true } });
    if (event.publishStatus !== "PUBLISHED" || !["CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"].includes(event.phase)) throw new ConflictError("Başvuru sonuçları yalnızca aday değerlendirme veya katılım onayı aşamasında açıklanabilir.");
    const application = await tx.application.findFirst({ where: { id: applicationId, eventId } });
    if (!application) throw new NotFoundError();
    if (application.resultPublishedAt) throw new ConflictError("Başvuru sonucu zaten yayınlanmış.");
    const now = new Date();
    if (input.status === "ACCEPTED") {
      if (application.studentStatus !== "VERIFIED") throw new ConflictError("Öğrenciliği doğrulanmamış başvuru kabul edilemez.");
      const quota = application.category === "PROGRAMMER" ? event.settings?.programmerQuota ?? 0 : event.settings?.designerQuota ?? 0;
      const held = await countHeldSeats(tx, eventId, application.category, now);
      if (held >= quota) throw new ConflictError("Bu kategorinin kontenjanı dolu.");
    }
    const changed = await tx.application.updateMany({ where: { id: applicationId, eventId, version: input.version, resultPublishedAt: null }, data: { status: input.status, publicResult: input.message, resultPublishedAt: now, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Başvuru değişmiş veya sonuç zaten yayınlanmış.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "application.result_published", entityType: "Application", entityId: applicationId, metadata: { status: input.status, source: "manual" } });
    if (input.status === "ACCEPTED") await createInvitation(tx, event, application, now);
    else await enqueueEmail(tx, { dedupeKey: "application-result:" + applicationId, to: application.email, subject: event.name + " · Başvuru sonucun açıklandı", text: "Başvuru sonucunu sana özel bağlantıdan görebilirsin:\n" + await createTrackingLink(tx, event, application.email), inAppText: "Başvuru sonucun açıklandı.\nAyrıntılar: " + applicationUrl(event.slug) });
  });
}
export async function downloadTranscript(actor: Actor, eventId: string, applicationId: string, fileId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const file = await db.storedFile.findFirst({ where: { id: fileId, applicationId, application: { eventId } } });
  if (!file) throw new NotFoundError();
  await writeAudit(db, { actorId: actor.id, eventId, action: "application.transcript_downloaded", entityType: "StoredFile", entityId: file.id });
  return readPrivateFile(file.storageKey);
}
