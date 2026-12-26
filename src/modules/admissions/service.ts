import "server-only";
import type { ApplicationCategory, ApplicationStatus } from "@/generated/prisma/enums";
import { db, type DbTx } from "@/lib/db";
import { createActivationToken } from "@/lib/auth";
import { type Actor, requireEventRole } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { formatDateTime } from "@/utils/format";
import { applicationUrl, createTrackingLink, publicApplicationEvent, requireApplicationAccess } from "@/modules/applications/access";
import { writeAudit } from "@/modules/audit/service";
import { enqueueEmail } from "@/modules/notifications/service";
import { admissionRulesSchema, categorySchema, criterionSchema, manualDecisionSchema, reviewSchema } from "./schemas";
import { countHeldSeats, loadRanking } from "./queries";

export const DECISION_PHASES = ["CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"] as const;
const REVIEW_PHASES = ["APPLICATION", "CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"];

async function lockEvent(tx: DbTx, eventId: string) {
  await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId }, include: { settings: true, applicationSettings: true } });
  if (!event) throw new NotFoundError();
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
  return event;
}

/** Kabul sonucu metni; yanıt son tarihi Türkiye saatiyle yazılır. */
export function resultMessage(status: Exclude<ApplicationStatus, "SUBMITTED" | "UNDER_REVIEW">, deadline?: Date) {
  switch (status) {
    case "ACCEPTED":
      return "Tebrikler, kampa asil katılımcı olarak kabul edildin. Katılımını " + formatDateTime(deadline!) + " tarihine kadar bu sayfadan onayla; süresi dolan davet geçersiz olur.";
    case "WAITLISTED":
      return "Yedek listedesin. Kontenjan açılırsa sıranla davet edilirsin ve e-posta ile bilgilendirilirsin.";
    case "REJECTED":
      return "Bu dönem kampa kabul edilemedin. İlgin için teşekkür ederiz; sonraki etkinliklerde başvurunu bekleriz.";
  }
}

/** Kabul daveti: başvuru ile aynı transaction içinde oluşturulur, bildirim kalıcı kuyruğa alınır. */
export async function createInvitation(tx: DbTx, event: { id: string; slug: string; name: string; applicationSettings: { invitationResponseHours: number } | null }, application: { id: string; email: string }, now: Date) {
  const deadline = new Date(now.getTime() + (event.applicationSettings?.invitationResponseHours ?? 72) * 3_600_000);
  await tx.admission.create({ data: { applicationId: application.id, eventId: event.id, responseDeadline: deadline, invitedAt: now } });
  const text = "Tebrikler! " + event.name + " için kabul edildin.\n\nKatılımını " + formatDateTime(deadline) + " tarihine kadar onaylaman gerekiyor. Süresi dolan davet geçersiz olur ve yerin yedek listedeki adaya verilir.\n\nOnay sayfası: ";
  await enqueueEmail(tx, {
    dedupeKey: "admission-invite:" + application.id,
    to: application.email,
    subject: event.name + " · Kampa kabul edildin",
    text: text + await createTrackingLink(tx, event, application.email),
    inAppText: text + applicationUrl(event.slug),
  });
  return deadline;
}

// ---------------------------------------------------------------------------
// Kriterler ve kurallar
// ---------------------------------------------------------------------------

export async function saveCriterion(actor: Actor, eventId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const { id, ...input } = criterionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    if (await tx.application.count({ where: { eventId, resultPublishedAt: { not: null }, rankPosition: { not: null } } })) throw new ConflictError("Sıralama ile sonuç yayınlandıktan sonra kriterler değiştirilemez.");
    const data = { ...input, description: input.description || null };
    try {
      if (id) {
        const previous = await tx.applicationCriterion.findFirst({ where: { id, eventId }, include: { _count: { select: { scores: true } } } });
        if (!previous) throw new NotFoundError();
        if (previous._count.scores > 0 && previous.maxScore !== input.maxScore) throw new ConflictError("Puan verilmiş kriterin en yüksek puanı değiştirilemez; yeni kriter oluşturun.");
        const updated = await tx.applicationCriterion.update({ where: { id }, data });
        await writeAudit(tx, { actorId: actor.id, eventId, action: "admission.criterion_updated", entityType: "ApplicationCriterion", entityId: id, metadata: { from: { weight: previous.weight, isActive: previous.isActive }, to: { weight: input.weight, isActive: input.isActive } } });
        return updated;
      }
      const created = await tx.applicationCriterion.create({ data: { ...data, eventId } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "admission.criterion_created", entityType: "ApplicationCriterion", entityId: created.id, metadata: { weight: input.weight } });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ValidationError("Bu etkinlikte aynı adlı bir kriter var.", { name: ["Bu ad kullanılıyor."] });
      throw error;
    }
  });
}

export async function saveAdmissionRules(actor: Actor, eventId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = admissionRulesSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    await tx.applicationSettings.upsert({ where: { eventId }, create: { eventId, ...input }, update: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "admission.rules_updated", entityType: "ApplicationSettings", entityId: eventId, metadata: input });
  });
}

// ---------------------------------------------------------------------------
// Organizatör değerlendirmesi ve manuel karar
// ---------------------------------------------------------------------------

/** Organizatör yalnızca kendi değerlendirmesini oluşturur/günceller (reviewerId oturumdaki kişidir). */
export async function saveReview(actor: Actor, eventId: string, applicationId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = reviewSchema.parse(raw);
  await db.$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (!REVIEW_PHASES.includes(event.phase)) throw new ConflictError("Aday değerlendirmesi bu aşamada yapılamaz.");
    const application = await tx.application.findFirst({ where: { id: applicationId, eventId }, select: { id: true, resultPublishedAt: true } });
    if (!application) throw new NotFoundError();
    if (application.resultPublishedAt) throw new ConflictError("Sonucu yayınlanan başvurunun puanları değiştirilemez.");
    const criteria = await tx.applicationCriterion.findMany({ where: { eventId, isActive: true } });
    if (!criteria.length) throw new ConflictError("Önce değerlendirme kriterlerini tanımlayın.");
    const errors: Record<string, string[]> = {};
    for (const c of criteria) {
      const score = input.scores[c.id];
      if (score === undefined) errors["score_" + c.id] = ["Bu kriteri puanlayın."];
      else if (score > c.maxScore) errors["score_" + c.id] = ["En fazla " + c.maxScore + " puan verilebilir."];
    }
    if (Object.keys(input.scores).some((id) => !criteria.some((c) => c.id === id))) throw new ValidationError("Tanımlı olmayan bir kriter puanlandı.");
    if (Object.keys(errors).length) throw new ValidationError("Tüm kriterleri geçerli puanlarla doldurun.", errors);
    const review = await tx.applicationReview.upsert({
      where: { applicationId_reviewerId: { applicationId, reviewerId: actor.id } },
      create: { applicationId, reviewerId: actor.id, note: input.note || null },
      update: { note: input.note || null },
    });
    for (const c of criteria) {
      await tx.applicationReviewScore.upsert({ where: { reviewId_criterionId: { reviewId: review.id, criterionId: c.id } }, create: { reviewId: review.id, criterionId: c.id, score: input.scores[c.id] }, update: { score: input.scores[c.id] } });
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: "admission.review_saved", entityType: "ApplicationReview", entityId: review.id, metadata: { applicationId } });
  });
}

export async function setManualDecision(actor: Actor, eventId: string, applicationId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = manualDecisionSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const application = await tx.application.findFirst({ where: { id: applicationId, eventId } });
    if (!application) throw new NotFoundError();
    if (input.decision === "ACCEPTED" && application.studentStatus !== "VERIFIED") throw new ConflictError("Öğrenciliği doğrulanmamış başvuru için kabul kararı verilemez.");
    const changed = await tx.application.updateMany({
      where: { id: applicationId, eventId, version: input.version, resultPublishedAt: null },
      data: { manualDecision: input.decision || null, manualDecisionReason: input.decision ? input.reason : null, version: { increment: 1 } },
    });
    if (!changed.count) throw new ConflictError("Başvuru değişmiş veya sonucu yayınlanmış; sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "admission.manual_decision_set", entityType: "Application", entityId: applicationId, metadata: { from: application.manualDecision, to: input.decision || null, reason: input.reason || null } });
  });
}

// ---------------------------------------------------------------------------
// Sonuç yayınlama, yedek daveti
// ---------------------------------------------------------------------------

/**
 * Sıralamaya göre, henüz sonucu açıklanmamış tüm başvuruların sonucunu tek transaction'da yayınlar.
 * Etkinlik satırı kilitlidir: aynı anda iki yayın veya davet kontenjanı aşamaz.
 */
export async function publishRankedResults(actor: Actor, eventId: string, now = new Date()) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  return db.$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (event.publishStatus !== "PUBLISHED" || !(DECISION_PHASES as readonly string[]).includes(event.phase)) throw new ConflictError("Başvuru sonuçları yalnızca aday değerlendirme veya katılım onayı aşamasında açıklanabilir.");
    const ranking = await loadRanking(tx, eventId, now);
    const rows = ranking.categories.flatMap((c) => c.rows);
    if (!rows.length) throw new ConflictError("Sonucu açıklanacak başvuru yok.");
    if (!ranking.criteria.length) throw new ConflictError("Önce en az bir aktif değerlendirme kriteri tanımlayın.");
    if (rows.some((r) => r.studentStatus === "PENDING")) throw new ConflictError("Öğrencilik kontrolü bekleyen başvurular var; önce kontrolü tamamlayın.");
    const unreviewed = rows.filter((r) => r.studentStatus === "VERIFIED" && r.score.reviewCount === 0);
    if (unreviewed.length) throw new ConflictError("Değerlendirilmemiş başvurular var: " + unreviewed.slice(0, 3).map((r) => r.fullName).join(", ") + (unreviewed.length > 3 ? "…" : ""));
    if (rows.some((r) => r.suggestion === null)) throw new ConflictError("Manuel kabul için kontenjan yetmiyor; manuel kararları gözden geçirin.");
    const counts = { ACCEPTED: 0, WAITLISTED: 0, REJECTED: 0 };
    for (const category of ranking.categories) {
      const last = await tx.application.aggregate({ where: { eventId, category: category.category, rankPosition: { not: null } }, _max: { rankPosition: true } });
      const offset = last._max.rankPosition ?? 0;
      for (const row of category.rows) {
        const status = row.suggestion!;
        const application = await tx.application.findUniqueOrThrow({ where: { id: row.id }, select: { id: true, email: true } });
        const deadline = status === "ACCEPTED" ? await createInvitation(tx, event, application, now) : undefined;
        const changed = await tx.application.updateMany({
          where: { id: row.id, version: row.version, resultPublishedAt: null },
          data: { status, publicResult: resultMessage(status, deadline), resultPublishedAt: now, rankScore: row.score.total, rankPosition: row.position === null ? null : offset + row.position, version: { increment: 1 } },
        });
        if (!changed.count) throw new ConflictError("Bir başvuru bu sırada değişti; sayfayı yenileyip tekrar deneyin.");
        counts[status] += 1;
        await writeAudit(tx, { actorId: actor.id, eventId, action: "application.result_published", entityType: "Application", entityId: row.id, metadata: { status, source: "ranking", score: row.score.total, position: row.position, reason: row.reason } });
        if (status !== "ACCEPTED") {
          await enqueueEmail(tx, { dedupeKey: "application-result:" + row.id, to: application.email, subject: event.name + " · Başvuru sonucun açıklandı", text: resultMessage(status) + "\n\nAyrıntılar: " + await createTrackingLink(tx, event, application.email), inAppText: resultMessage(status) + "\n\nAyrıntılar: " + applicationUrl(event.slug) });
        }
      }
    }
    return counts;
  });
}

/** Boş koltuk varsa kategorideki en üst sıradaki yedeği davet eder. */
export async function inviteFromWaitlist(actor: Actor, eventId: string, rawCategory: unknown, now = new Date()) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const category: ApplicationCategory = categorySchema.parse(rawCategory);
  return db.$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (event.publishStatus !== "PUBLISHED" || !(DECISION_PHASES as readonly string[]).includes(event.phase)) throw new ConflictError("Yedek daveti yalnızca aday değerlendirme veya katılım onayı aşamasında yapılabilir.");
    await expireInTransaction(tx, now, eventId);
    const quota = category === "PROGRAMMER" ? event.settings?.programmerQuota ?? 0 : event.settings?.designerQuota ?? 0;
    if ((await countHeldSeats(tx, eventId, category, now)) >= quota) throw new ConflictError("Bu kategoride boş kontenjan yok.");
    const next = await tx.application.findFirst({
      where: { eventId, category, status: "WAITLISTED", resultPublishedAt: { not: null }, studentStatus: "VERIFIED", admission: null },
      orderBy: [{ rankPosition: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    });
    if (!next) throw new ConflictError("Davet edilebilecek yedek aday kalmadı.");
    const deadline = await createInvitation(tx, event, next, now);
    await tx.application.update({ where: { id: next.id }, data: { status: "ACCEPTED", publicResult: resultMessage("ACCEPTED", deadline), version: { increment: 1 } } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "admission.waitlist_invited", entityType: "Application", entityId: next.id, metadata: { category, position: next.rankPosition } });
    return { applicationId: next.id, fullName: next.fullName };
  });
}

// ---------------------------------------------------------------------------
// Katılım onayı (aday) ve süre aşımı
// ---------------------------------------------------------------------------

async function expireInTransaction(tx: DbTx, now: Date, eventId?: string) {
  const overdue = await tx.admission.findMany({ where: { status: "INVITED", responseDeadline: { lte: now }, ...(eventId ? { eventId } : {}) }, select: { id: true, eventId: true, application: { select: { email: true, event: { select: { name: true, slug: true } } } } } });
  for (const admission of overdue) {
    const changed = await tx.admission.updateMany({ where: { id: admission.id, status: "INVITED" }, data: { status: "EXPIRED" } });
    if (!changed.count) continue;
    await writeAudit(tx, { actorId: null, eventId: admission.eventId, action: "admission.expired", entityType: "Admission", entityId: admission.id });
    await enqueueEmail(tx, { dedupeKey: "admission-expired:" + admission.id, to: admission.application.email, subject: admission.application.event.name + " · Katılım davetinin süresi doldu", text: "Katılım davetine süresi içinde yanıt verilmediği için davet geçersiz oldu. Ayrıntılar: " + applicationUrl(admission.application.event.slug) });
  }
  return overdue.length;
}

/** Zamanlanmış iş: süresi dolan davetleri geçersiz kılar (worker döngüsünden çağrılır; sayfa ziyaretine bağlı değildir). */
export async function expireOverdueAdmissions(now = new Date()) {
  return db.$transaction((tx) => expireInTransaction(tx, now));
}

export type AdmissionResponse = { status: "CONFIRMED" | "DECLINED" | "EXPIRED"; activation: "sent" | "existing_account" | "failed" | null };

/**
 * Adayın kendi başvuru oturumuyla katılımını onaylaması veya reddetmesi.
 * Onayda hesabı varsa yeniden kullanılır, yoksa oluşturulur; etkinliğe katılımcı olarak eklenir.
 * Aktivasyon e-postası işlem tamamlandıktan sonra kuyruğa alınır; hatası onayı geri almaz.
 */
export async function respondToAdmission(slug: string, sessionToken: string | undefined, rawDecision: unknown, now = new Date()): Promise<AdmissionResponse> {
  const decision = rawDecision === "confirm" ? "confirm" : rawDecision === "decline" ? "decline" : null;
  if (!decision) throw new ValidationError("Geçersiz yanıt.");
  const publicEvent = await publicApplicationEvent(slug);
  await requireApplicationAccess(publicEvent.id, sessionToken);
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM events WHERE id = ${publicEvent.id}::uuid FOR UPDATE`;
    const access = await requireApplicationAccess(publicEvent.id, sessionToken, tx);
    const application = await tx.application.findUnique({ where: { eventId_email: { eventId: publicEvent.id, email: access.email } }, include: { admission: true, event: true } });
    const admission = application?.admission;
    if (!application || !admission) throw new NotFoundError("Yanıt verilebilecek bir katılım davetin yok.");
    if (admission.status !== "INVITED") throw new ConflictError("Bu davete daha önce yanıt verildi.");
    if (admission.responseDeadline <= now) {
      await tx.admission.update({ where: { id: admission.id }, data: { status: "EXPIRED" } });
      await writeAudit(tx, { actorId: null, eventId: application.eventId, action: "admission.expired", entityType: "Admission", entityId: admission.id });
      return { status: "EXPIRED" as const, user: null };
    }
    if (decision === "decline") {
      await tx.admission.update({ where: { id: admission.id }, data: { status: "DECLINED", respondedAt: now } });
      await writeAudit(tx, { actorId: null, eventId: application.eventId, action: "admission.declined", entityType: "Admission", entityId: admission.id, metadata: { accessId: access.id } });
      return { status: "DECLINED" as const, user: null };
    }
    let user = await tx.user.findUnique({ where: { email: application.email }, include: { accounts: { where: { providerId: "credential" }, select: { id: true } } } });
    if (user && !user.isActive) throw new ConflictError("Bu e-postaya ait hesap pasif durumda. Organizasyon ekibiyle iletişime geçin.");
    const created = !user;
    if (!user) user = await tx.user.create({ data: { name: application.fullName, email: application.email }, include: { accounts: { where: { providerId: "credential" }, select: { id: true } } } });
    await tx.eventMembership.upsert({ where: { eventId_userId_role: { eventId: application.eventId, userId: user.id, role: "PARTICIPANT" } }, create: { eventId: application.eventId, userId: user.id, role: "PARTICIPANT", category: application.category }, update: { category: application.category } });
    await tx.admission.update({ where: { id: admission.id }, data: { status: "CONFIRMED", respondedAt: now, userId: user.id } });
    await writeAudit(tx, { actorId: null, eventId: application.eventId, action: "admission.confirmed", entityType: "Admission", entityId: admission.id, metadata: { userId: user.id, accountCreated: created } });
    return { status: "CONFIRMED" as const, user: { id: user.id, email: user.email, name: user.name, hasPassword: user.accounts.length > 0, admissionId: admission.id, eventName: application.event.name } };
  });
  if (outcome.status !== "CONFIRMED" || !outcome.user) return { status: outcome.status, activation: null };
  const u = outcome.user;
  if (u.hasPassword) {
    await enqueueEmail(db, { dedupeKey: "admission-confirmed:" + u.admissionId, to: u.email, subject: u.eventName + " · Katılımın onaylandı", text: "Katılımın onaylandı. Mevcut hesabınla giriş yaparak kamp paneline ulaşabilirsin: " + env().APP_URL + "/login" });
    return { status: "CONFIRMED", activation: "existing_account" };
  }
  try {
    const token = await createActivationToken(u.id);
    await enqueueEmail(db, {
      dedupeKey: "admission-activation:" + u.admissionId,
      to: u.email,
      subject: u.eventName + " · Hesabını etkinleştir",
      text: "Merhaba " + u.name + ",\n\nKatılımın onaylandı ve senin için bir katılımcı hesabı hazırlandı. Şifreni belirleyip hesabını etkinleştirmek için aşağıdaki bağlantıyı kullan. Bağlantı 72 saat geçerlidir ve yalnızca bir kez kullanılabilir.\n\n" + env().APP_URL + "/reset-password?token=" + encodeURIComponent(token) + "&activate=1",
    });
    return { status: "CONFIRMED", activation: "sent" };
  } catch (error) {
    console.error("[admissions] Aktivasyon bağlantısı hazırlanamadı", error);
    await writeAudit(db, { actorId: null, action: "user.activation_email_failed", entityType: "User", entityId: u.id });
    return { status: "CONFIRMED", activation: "failed" };
  }
}
