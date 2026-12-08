import "server-only";
import { db, type DbTx } from "@/lib/db";
import { type Actor, requireEventRole } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { env } from "@/lib/env";
import { OPTIONAL_APPLICATION_KEYS } from "@/config/application-fields";
import { applicationSchema, studentReviewSchema, resultSchema } from "./schemas";
import { isApplicationOpen, publicApplicationEvent, requireApplicationAccess } from "./access";
import { stageTranscript, discardStagedTranscript, readPrivateFile } from "@/lib/storage";
import { enqueueEmail } from "@/modules/notifications/service";
import { writeAudit } from "@/modules/audit/service";

const nullable = (v: string) => v || null;
async function lockEvent(tx: DbTx, eventId: string) { await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`; }
export async function submitApplication(slug: string, sessionToken: string | undefined, raw: unknown, transcript?: File) {
  const event = await publicApplicationEvent(slug);
  await requireApplicationAccess(event.id, sessionToken);
  const input = applicationSchema.parse(raw);
  if (!isApplicationOpen(event)) throw new ConflictError("Başvuru dönemi kapalı; yeni başvuru veya güncelleme yapılamaz.");
  const staged = transcript?.size ? await stageTranscript(transcript) : null;
  try {
    return await db.$transaction(async tx => {
      await lockEvent(tx, event.id);
      const currentEvent = await publicApplicationEvent(slug, tx);
      if (!isApplicationOpen(currentEvent)) throw new ConflictError("Başvuru dönemi sona erdi.");
      const access = await requireApplicationAccess(event.id, sessionToken, tx);
      return persistVerifiedApplication(tx, currentEvent, access, input, staged);

    });
  } catch (error) {
    if (staged) await discardStagedTranscript(staged.storageKey);
    if (isUniqueViolation(error)) throw new ConflictError("Aynı etkinlikte bu öğrenci numarası veya e-posta ile ikinci başvuru yapılamaz.");
    throw error;
  }
}
type ApplicationInput = ReturnType<typeof applicationSchema.parse>;
type PublicEvent = Awaited<ReturnType<typeof publicApplicationEvent>>;
type Transcript = Awaited<ReturnType<typeof stageTranscript>>;

export async function validateApplicationInput(tx: DbTx, currentEvent: PublicEvent, input: ApplicationInput, email: string, previous: import("@/generated/prisma/client").Application | null = null) {
      const numericEmail = email.split("@")[0];
      if (/^\d+$/.test(numericEmail) && numericEmail !== input.studentNumber) throw new ValidationError("Öğrenci numarası, doğrulanan e-posta adresiyle eşleşmeli.", { studentNumber: ["E-posta adresindeki öğrenci numarasını kullanın."] });
      const faculty = await tx.faculty.findFirst({ where: { id: input.facultyId, isActive: true } });
      if (!faculty) throw new ValidationError("Aktif bir fakülte veya yüksekokul seçin.");
      const department = input.departmentId ? await tx.department.findFirst({ where: { id: input.departmentId, facultyId: faculty.id, isActive: true } }) : null;
      if (input.departmentId && !department) throw new ValidationError("Bölüm, seçilen fakülte veya yüksekokula ait olmalı.", { departmentId: ["Bu fakülteye ait bir bölüm seçin."] });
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
  return { data, customFields };
}

export async function persistVerifiedApplication(tx: DbTx, event: PublicEvent, access: { id: string; email: string; emailVerifiedAt: Date | null }, input: ApplicationInput, staged: Transcript | null, notify = true) {
  if (!access.emailVerifiedAt) throw new ValidationError("Başvuru için e-posta doğrulaması zorunludur.");
  const slug = event.slug;
  const previous = await tx.application.findUnique({ where: { eventId_email: { eventId: event.id, email: access.email } } });
  if (previous ? previous.version !== input.version : input.version !== 0) throw new ConflictError("Başvurunuz başka bir işlemle değişti. Sayfayı yenileyin.");
  if (!previous && !staged) throw new ValidationError("Transkript zorunludur.", { transcript: ["PDF transkript yükleyin."] });
  if (previous?.resultPublishedAt) throw new ConflictError("Sonucu yayınlanan başvuru değiştirilemez.");
  const { data, customFields } = await validateApplicationInput(tx, event, input, access.email, previous);
      const identityChanged = previous && (staged || previous.fullName !== data.fullName || previous.studentNumber !== data.studentNumber || previous.facultyId !== data.facultyId || previous.departmentName !== data.departmentName || previous.grade !== data.grade);
      const application = previous
        ? await tx.application.update({ where: { id: previous.id, version: input.version }, data: { ...data, version: { increment: 1 }, ...(identityChanged ? { studentStatus: "PENDING" as const, studentReviewNote: null, studentReviewedById: null, studentReviewedAt: null } : {}) } })
        : await tx.application.create({ data: { ...data, eventId: event.id, email: access.email, emailVerifiedAt: access.emailVerifiedAt! } });
      if (staged) await tx.storedFile.create({ data: { ...staged, applicationId: application.id } });
      for (const field of customFields) await tx.applicationAnswer.upsert({ where: { applicationId_fieldId: { applicationId: application.id, fieldId: field.id } }, create: { applicationId: application.id, fieldId: field.id, labelSnapshot: field.label, value: input.answers[field.key] ?? "" }, update: { labelSnapshot: field.label, value: input.answers[field.key] ?? "" } });
      await writeAudit(tx, { actorId: null, eventId: event.id, action: previous ? "application.updated" : "application.submitted", entityType: "Application", entityId: application.id, metadata: { accessId: access.id, version: application.version, transcriptReplaced: !!staged } });
      if (notify) await enqueueEmail(tx, { dedupeKey: "application:" + application.id + ":v" + application.version, to: access.email, subject: event.name + (previous ? " · Başvurun güncellendi" : " · Başvurun alındı"), text: "Başvuru bilgilerin kaydedildi. Öğrencilik durumun organizasyon ekibi tarafından kontrol edilecek.\nBaşvuru ve takip: " + env().APP_URL + "/events/" + slug + "/apply" });
      return { id: application.id, version: application.version };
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
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, include: { settings: true } });
    if (event.publishStatus !== "PUBLISHED" || !["CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"].includes(event.phase)) throw new ConflictError("Başvuru sonuçları yalnızca aday değerlendirme veya katılım onayı aşamasında açıklanabilir.");
    const application = await tx.application.findFirst({ where: { id: applicationId, eventId } });
    if (!application) throw new NotFoundError();
    if (input.status === "ACCEPTED") {
      if (application.studentStatus !== "VERIFIED") throw new ConflictError("Öğrenciliği doğrulanmamış başvuru kabul edilemez.");
      const quota = application.category === "PROGRAMMER" ? event.settings?.programmerQuota ?? 0 : event.settings?.designerQuota ?? 0;
      const accepted = await tx.application.count({ where: { eventId, category: application.category, status: "ACCEPTED", id: { not: applicationId } } });
      if (accepted >= quota) throw new ConflictError("Bu kategorinin kontenjanı dolu.");
    }
    const changed = await tx.application.updateMany({ where: { id: applicationId, eventId, version: input.version, resultPublishedAt: null }, data: { status: input.status, publicResult: input.message, resultPublishedAt: new Date(), version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Başvuru değişmiş veya sonuç zaten yayınlanmış.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "application.result_published", entityType: "Application", entityId: applicationId, metadata: { status: input.status } });
    await enqueueEmail(tx, { dedupeKey: "application-result:" + applicationId, to: application.email, subject: event.name + " · Başvuru sonucun açıklandı", text: "Başvuru sonucuna doğrulanmış e-posta bağlantınla erişebilirsin:\n" + env().APP_URL + "/events/" + event.slug + "/apply" });
  });
}
export async function downloadTranscript(actor: Actor, eventId: string, applicationId: string, fileId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const file = await db.storedFile.findFirst({ where: { id: fileId, applicationId, application: { eventId } } });
  if (!file) throw new NotFoundError();
  await writeAudit(db, { actorId: actor.id, eventId, action: "application.transcript_downloaded", entityType: "StoredFile", entityId: file.id });
  return readPrivateFile(file.storageKey);
}
