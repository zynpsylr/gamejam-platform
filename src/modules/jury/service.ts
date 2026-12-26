import "server-only";
import { db, type DbTx } from "@/lib/db";
import { type Actor, hasEventRole } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { publicGameWhere } from "@/modules/games/access";
import { enqueueEmail, enqueueTemplatedEmail } from "@/modules/notifications/service";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { DEFAULT_CRITERIA, juryWindow, validateScores, voteWindow } from "./rules";
import { assignmentSchema, awardSchema, criterionSchema, evaluationSchema, reasonSchema } from "./schemas";

async function hasSubmittedEvaluations(tx: DbTx, eventId: string) {
  return (await tx.evaluation.count({ where: { status: "SUBMITTED", assignment: { eventId } } })) > 0;
}
function assertResultsOpen(event: { resultsPublishedAt: Date | null }) {
  if (event.resultsPublishedAt) throw new ConflictError("Sonuçlar yayınlandı. Değişiklik için önce sonuç yayınını gerekçeyle geri alın.");
}

// ── Ölçütler ───────────────────────────────────────────────────────────────
export async function saveCriterion(actor: Actor, eventId: string, criterionId: string | null, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = criterionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    const locked = await hasSubmittedEvaluations(tx, eventId);
    if (!criterionId) {
      if (locked) throw new ConflictError("Onaylanmış değerlendirme varken yeni ölçüt eklenemez; puanlar karşılaştırılamaz hale gelir.");
      const created = await tx.evaluationCriterion.create({ data: { eventId, ...input } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "criterion.created", entityType: "EvaluationCriterion", entityId: created.id });
      return created;
    }
    const current = await tx.evaluationCriterion.findFirst({ where: { id: criterionId, eventId } });
    if (!current) throw new NotFoundError("Ölçüt bulunamadı.");
    if (locked && (current.maxScore !== input.maxScore || current.weight !== input.weight || current.isActive !== input.isActive)) {
      throw new ConflictError("Onaylanmış değerlendirme varken puan ölçeği, ağırlık veya etkinlik durumu değiştirilemez.");
    }
    await tx.evaluationCriterion.update({ where: { id: criterionId }, data: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "criterion.updated", entityType: "EvaluationCriterion", entityId: criterionId, metadata: { from: { maxScore: current.maxScore, weight: current.weight, isActive: current.isActive }, to: { maxScore: input.maxScore, weight: input.weight, isActive: input.isActive } } });
  });
}

export async function addDefaultCriteria(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (await tx.evaluationCriterion.count({ where: { eventId } })) throw new ConflictError("Bu etkinlikte zaten ölçüt var.");
    await tx.evaluationCriterion.createMany({ data: DEFAULT_CRITERIA.map((c, i) => ({ eventId, ...c, sortOrder: (i + 1) * 10 })) });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "criterion.defaults_added", entityType: "Event", entityId: eventId });
  });
}

// ── Atamalar ───────────────────────────────────────────────────────────────
async function assertAssignable(tx: DbTx, eventId: string, juryId: string, gameId: string) {
  const [role, game] = await Promise.all([
    tx.eventMembership.findFirst({ where: { eventId, userId: juryId, role: "JURY", user: { isActive: true } }, select: { id: true } }),
    tx.game.findFirst({ where: { id: gameId, eventId, submittedAt: { not: null } }, select: { teamId: true } }),
  ]);
  if (!role) throw new ValidationError("Seçilen kişi bu etkinliğin jüri üyesi değil.");
  if (!game) throw new NotFoundError("Teslim edilmiş oyun bulunamadı.");
  // Çıkar çatışması: takımda bulunmuş (ayrılmış olsa bile) biri o oyunu değerlendiremez.
  if (await tx.teamMember.findFirst({ where: { teamId: game.teamId, userId: juryId }, select: { id: true } })) throw new ConflictError("Jüri üyesi bu oyunun takımında yer aldığı için değerlendiremez.");
}

export async function setAssignment(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { juryId, gameId, active } = assignmentSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    const existing = await tx.juryAssignment.findUnique({ where: { juryId_gameId: { juryId, gameId } }, include: { evaluation: { select: { status: true } } } });
    if (active) {
      await assertAssignable(tx, eventId, juryId, gameId);
      if (existing?.isActive) return;
      const row = existing ? await tx.juryAssignment.update({ where: { id: existing.id }, data: { isActive: true } }) : await tx.juryAssignment.create({ data: { eventId, juryId, gameId } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "jury.assigned", entityType: "JuryAssignment", entityId: row.id });
      const jury = await tx.user.findUniqueOrThrow({ where: { id: juryId }, select: { email: true } });
      await enqueueEmail(tx, { dedupeKey: `jury-assigned:${row.id}`, to: jury.email, subject: `${event.name} · Değerlendirme ataması`, text: `Size değerlendirilecek yeni bir oyun atandı.\n\n${env().APP_URL}/jury` });
      return;
    }
    if (!existing || !existing.isActive || existing.eventId !== eventId) return;
    if (existing.evaluation?.status === "SUBMITTED") throw new ConflictError("Onaylanmış değerlendirmesi olan atama kaldırılamaz.");
    await tx.juryAssignment.update({ where: { id: existing.id }, data: { isActive: false } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "jury.unassigned", entityType: "JuryAssignment", entityId: existing.id });
  });
}

/** Tüm jüri üyelerini teslim edilmiş tüm oyunlara atar (çıkar çatışması olanlar atlanır). */
export async function assignAllJury(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    const [jury, games] = await Promise.all([
      tx.eventMembership.findMany({ where: { eventId, role: "JURY", user: { isActive: true } }, select: { userId: true, user: { select: { email: true } } } }),
      tx.game.findMany({ where: { eventId, submittedAt: { not: null } }, select: { id: true, team: { select: { members: { select: { userId: true } } } } } }),
    ]);
    let created = 0;
    for (const j of jury) {
      let assigned = 0;
      for (const g of games) {
        if (g.team.members.some((m) => m.userId === j.userId)) continue;
        const existing = await tx.juryAssignment.findUnique({ where: { juryId_gameId: { juryId: j.userId, gameId: g.id } } });
        if (existing?.isActive) continue;
        if (existing) await tx.juryAssignment.update({ where: { id: existing.id }, data: { isActive: true } });
        else await tx.juryAssignment.create({ data: { eventId, juryId: j.userId, gameId: g.id } });
        assigned += 1;
      }
      created += assigned;
      if (assigned) await enqueueEmail(tx, { dedupeKey: `jury-assigned-all:${eventId}:${j.userId}:${new Date().toISOString().slice(0, 13)}`, to: j.user.email, subject: `${event.name} · Değerlendirme atamaları`, text: `Değerlendirmeniz için oyunlar atandı.\n\n${env().APP_URL}/jury` });
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: "jury.assigned_all", entityType: "Event", entityId: eventId, metadata: { created } });
    return { created };
  });
}

// ── Değerlendirme ─────────────────────────────────────────────────────────
/** Jüri yalnızca kendi etkin atamasını, değerlendirme penceresinde ve onaylamadan önce düzenleyebilir. */
export async function saveEvaluation(actor: Actor, assignmentId: string, raw: unknown) {
  const input = evaluationSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const assignment = await tx.juryAssignment.findFirst({ where: { id: assignmentId, juryId: actor.id, isActive: true }, include: { game: { select: { finalVersionId: true, title: true } }, evaluation: true } });
    if (!assignment || !(await hasEventRole(actor, assignment.eventId, ["JURY"]))) throw new NotFoundError("Değerlendirme bulunamadı.");
    const event = await lockEditableEvent(tx, assignment.eventId);
    assertResultsOpen(event);
    const window = juryWindow(event);
    if (!window.open) throw new ConflictError(window.notStarted ? "Jüri değerlendirmesi henüz başlamadı." : "Jüri değerlendirme süresi sona erdi.");
    if (!assignment.game.finalVersionId) throw new ConflictError("Oyunun nihai sürümü yok.");
    const criteria = await tx.evaluationCriterion.findMany({ where: { eventId: assignment.eventId, isActive: true }, select: { id: true, maxScore: true, weight: true } });
    if (!criteria.length) throw new ConflictError("Organizatör henüz değerlendirme ölçütlerini tanımlamadı.");
    const errors = validateScores(criteria, input.scores, input.submit);
    if (Object.keys(errors).length) throw new ValidationError(input.submit ? "Onaylamak için tüm ölçütlere geçerli puan verin." : "Puanları kontrol edin.", errors);
    let evaluation = assignment.evaluation;
    if (evaluation?.status === "SUBMITTED") throw new ConflictError("Onaylanmış değerlendirme değiştirilemez.");
    if (!evaluation) {
      if (input.version !== 0) throw new ConflictError("Değerlendirme bu arada değişti. Sayfayı yenileyin.");
      evaluation = await tx.evaluation.create({ data: { assignmentId, gameVersionId: assignment.game.finalVersionId } });
    } else {
      const changed = await tx.evaluation.updateMany({ where: { id: evaluation.id, version: input.version, status: "DRAFT" }, data: { version: { increment: 1 } } });
      if (!changed.count) throw new ConflictError("Değerlendirme bu arada değişti. Sayfayı yenileyin.");
    }
    for (const c of criteria) {
      const score = input.scores[c.id];
      if (score === null || score === undefined) await tx.evaluationScore.deleteMany({ where: { evaluationId: evaluation.id, criterionId: c.id } });
      else await tx.evaluationScore.upsert({ where: { evaluationId_criterionId: { evaluationId: evaluation.id, criterionId: c.id } }, update: { score }, create: { evaluationId: evaluation.id, criterionId: c.id, score } });
    }
    await tx.evaluation.update({ where: { id: evaluation.id }, data: { comment: input.comment, ...(input.submit ? { status: "SUBMITTED", submittedAt: new Date() } : {}) } });
    if (input.submit) await writeAudit(tx, { actorId: actor.id, eventId: assignment.eventId, action: "evaluation.submitted", entityType: "Evaluation", entityId: evaluation.id, metadata: { gameVersionId: evaluation.gameVersionId } });
    return { submitted: input.submit };
  });
}

/** Organizatör onaylanmış değerlendirmeyi gerekçeyle taslağa geri açar (sonuçlar yayınlanmadan). */
export async function reopenEvaluation(actor: Actor, evaluationId: string, raw: unknown) {
  const { reason } = reasonSchema.parse(raw);
  const evaluation = await db.evaluation.findUnique({ where: { id: evaluationId }, select: { assignment: { select: { eventId: true, jury: { select: { email: true } } } } } });
  if (!evaluation) throw new NotFoundError("Değerlendirme bulunamadı.");
  const { eventId } = evaluation.assignment;
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    const changed = await tx.evaluation.updateMany({ where: { id: evaluationId, status: "SUBMITTED" }, data: { status: "DRAFT", submittedAt: null, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Değerlendirme zaten taslakta.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "evaluation.reopened", entityType: "Evaluation", entityId: evaluationId, metadata: { reason } });
    await enqueueEmail(tx, { dedupeKey: `evaluation-reopened:${evaluationId}:${Date.now()}`, to: evaluation.assignment.jury.email, subject: `${event.name} · Değerlendirme yeniden açıldı`, text: `Bir değerlendirmeniz organizatör tarafından yeniden düzenlemeye açıldı.\nGerekçe: ${reason}\n\n${env().APP_URL}/jury` });
  });
}

// ── Ödüller ve sonuçlar ────────────────────────────────────────────────────
export async function saveAward(actor: Actor, eventId: string, awardId: string | null, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = awardSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    if (input.gameId && !(await tx.game.findFirst({ where: { id: input.gameId, eventId, submittedAt: { not: null } }, select: { id: true } }))) throw new NotFoundError("Teslim edilmiş oyun bulunamadı.");
    if (!awardId) {
      const created = await tx.award.create({ data: { eventId, ...input } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "award.created", entityType: "Award", entityId: created.id, metadata: { gameId: input.gameId } });
      return created;
    }
    const current = await tx.award.findFirst({ where: { id: awardId, eventId } });
    if (!current) throw new NotFoundError("Ödül bulunamadı.");
    await tx.award.update({ where: { id: awardId }, data: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "award.updated", entityType: "Award", entityId: awardId, metadata: { from: current.gameId, to: input.gameId } });
  });
}

async function assertEvaluationsComplete(tx: DbTx, eventId: string) {
  const [active, submitted] = await Promise.all([
    tx.juryAssignment.count({ where: { eventId, isActive: true } }),
    tx.juryAssignment.count({ where: { eventId, isActive: true, evaluation: { status: "SUBMITTED" } } }),
  ]);
  if (!active) throw new ConflictError("Jüri ataması olmadan sonuç yayınlanamaz.");
  if (submitted < active) throw new ConflictError(`Tamamlanmamış ${active - submitted} değerlendirme var. Tüm değerlendirmeler onaylanınca sonuçları yayınlayın.`);
}

/** Sonuçları açar, zamanlamayı kapatır ve takım üyelerine bildirim gönderir. Koşullar çağrıdan önce denetlenir. */
async function applyPublication(tx: DbTx, event: { id: string; name: string; slug: string }, actorId: string | null, now: Date) {
  const eventId = event.id;
  await tx.event.update({ where: { id: eventId }, data: { resultsPublishedAt: now, resultsScheduled: false } });
  await writeAudit(tx, { actorId, eventId, action: actorId ? "results.published" : "results.published_scheduled", entityType: "Event", entityId: eventId });
  const members = await tx.teamMember.findMany({ where: { eventId, leftAt: null }, select: { user: { select: { email: true } } } });
  for (const m of members) await enqueueTemplatedEmail(tx, "results-published", { dedupeKey: `results-published:${eventId}:${m.user.email}`, to: m.user.email, vars: { etkinlik: event.name, baglanti: `${env().APP_URL}/events/${event.slug}#sonuclar` } });
}

/** Sonuç yayını: tüm etkin atamalar onaylanmış olmalı. */
export async function publishResults(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    await assertEvaluationsComplete(tx, eventId);
    await applyPublication(tx, event, actor.id, new Date());
  });
}

/**
 * Sonuçların takvimdeki "Sonuç açıklama" tarihinde kendiliğinden yayınlanmasını açar veya kapatır.
 * Koşullar hem burada hem yayın anında denetlenir; o arada bir değerlendirme geri açılırsa yayın bekler.
 */
export async function setResultsScheduled(actor: Actor, eventId: string, scheduled: boolean, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    assertResultsOpen(event);
    if (event.resultsScheduled === scheduled) return;
    if (scheduled) {
      if (!event.resultsAt || event.resultsAt <= now) throw new ConflictError("Önce “Kamp takvimi” sekmesinden ileri bir “Sonuç açıklama” tarihi girin.");
      await assertEvaluationsComplete(tx, eventId);
    }
    await tx.event.update({ where: { id: eventId }, data: { resultsScheduled: scheduled } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: scheduled ? "results.scheduled" : "results.schedule_cancelled", entityType: "Event", entityId: eventId, metadata: { resultsAt: event.resultsAt?.toISOString() ?? null } });
  });
}

/** İşçi: açıklama zamanı gelen sonuçları yayınlar. Satır kilidi sayesinde eş zamanlı işçilerde tek yayın olur. */
export async function publishDueResults(now = new Date()) {
  const due = await db.event.findMany({ where: { resultsScheduled: true, resultsPublishedAt: null, resultsAt: { lte: now }, publishStatus: "PUBLISHED" }, select: { id: true }, take: 20 });
  let published = 0;
  for (const { id } of due) {
    try {
      await db.$transaction(async (tx) => {
        const event = await lockEditableEvent(tx, id);
        if (!event.resultsScheduled || event.resultsPublishedAt || !event.resultsAt || event.resultsAt > now) return;
        await assertEvaluationsComplete(tx, id);
        await applyPublication(tx, event, null, now);
        published += 1;
      });
    } catch (error) {
      // Koşul bozulduysa (ör. değerlendirme yeniden açıldı) zamanlama açık kalır; tamamlanınca sonraki turda yayınlanır.
      if (!(error instanceof ConflictError)) throw error;
    }
  }
  return published;
}

export async function unpublishResults(actor: Actor, eventId: string, raw: unknown) {
  const { reason } = reasonSchema.parse(raw);
  await requireEventOrganizer(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    if (!event.resultsPublishedAt) throw new ConflictError("Sonuçlar yayında değil.");
    await tx.event.update({ where: { id: eventId }, data: { resultsPublishedAt: null } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "results.unpublished", entityType: "Event", entityId: eventId, metadata: { reason } });
  });
}

// ── Halk oylaması ─────────────────────────────────────────────────────────
/** Giriş yapmış ve e-postası doğrulanmış kullanıcı, pencere açıkken etkinlikte tek oy verir; oyunu değiştirebilir. Takım üyesi kendi oyununa oy veremez. */
export async function castVote(actor: Actor, gameId: string) {
  const game = await db.game.findFirst({ where: { id: gameId, ...publicGameWhere }, select: { id: true, eventId: true, teamId: true, event: { select: { publicVoteStartsAt: true, publicVoteEndsAt: true } } } });
  if (!game) throw new NotFoundError("Oyun bulunamadı.");
  if (!voteWindow(game.event).open) throw new ConflictError("Halk oylaması şu anda açık değil.");
  const [user, ownTeam] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { emailVerified: true } }),
    db.teamMember.findFirst({ where: { teamId: game.teamId, userId: actor.id }, select: { id: true } }),
  ]);
  if (!user.emailVerified) throw new ConflictError("Oy vermek için e-posta adresinizi doğrulayın.");
  if (ownTeam) throw new ConflictError("Kendi takımınızın oyununa oy veremezsiniz.");
  await db.publicVote.upsert({ where: { eventId_userId: { eventId: game.eventId, userId: actor.id } }, update: { gameId }, create: { eventId: game.eventId, gameId, userId: actor.id } });
}
