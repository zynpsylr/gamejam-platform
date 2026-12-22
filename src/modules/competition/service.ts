import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { enqueueEmail } from "@/modules/notifications/service";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { competitionSchema, extensionSchema } from "./schemas";

export async function saveCompetition(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = competitionSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    const existing = await tx.competition.findUnique({ where: { eventId } });
    if ((existing?.version ?? 0) !== version) throw new ConflictError("Yarışma ayarları başka biri tarafından değiştirildi. Sayfayı yenileyin.");
    // Açıklanmış tema değişirse yeniden bildirim gönderilir.
    const themeChanged = existing && (existing.theme !== input.theme || existing.themeRevealAt?.getTime() !== input.themeRevealAt?.getTime());
    await tx.competition.upsert({
      where: { eventId },
      create: { eventId, ...input },
      update: { ...input, version: { increment: 1 }, ...(themeChanged ? { revealNotifiedAt: null } : {}) },
    });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "competition.updated", entityType: "Competition", entityId: eventId, metadata: { themeSet: !!input.theme, themeRevealAt: input.themeRevealAt?.toISOString() ?? null, rulesChanged: existing?.rules !== input.rules } });
  });
}

/** Yetkili süre uzatma: yalnızca ileri alınabilir, gerekçe ve önceki değerler denetim kaydında saklanır. */
export async function extendCompetition(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = extensionSchema.parse(raw);
  await db.$transaction(async (tx) => {
    const event = await lockEditableEvent(tx, eventId);
    if (!event.competitionEndsAt || !event.submissionDeadline) throw new ConflictError("Önce kamp takviminde yarışma bitişi ve teslim son tarihini girin.");
    if (input.competitionEndsAt! < event.competitionEndsAt || input.submissionDeadline! < event.submissionDeadline) throw new ConflictError("Süre uzatmada tarihler yalnızca ileri alınabilir.");
    if (event.juryStartsAt && input.submissionDeadline! >= event.juryStartsAt) throw new ConflictError("Yeni teslim son tarihi jüri değerlendirmesinin başlangıcından önce olmalı.");
    await tx.event.update({ where: { id: eventId }, data: { competitionEndsAt: input.competitionEndsAt, submissionDeadline: input.submissionDeadline } });
    await writeAudit(tx, {
      actorId: actor.id, eventId, action: "competition.extended", entityType: "Event", entityId: eventId,
      metadata: { reason: input.reason, from: { competitionEndsAt: event.competitionEndsAt.toISOString(), submissionDeadline: event.submissionDeadline.toISOString() }, to: { competitionEndsAt: input.competitionEndsAt!.toISOString(), submissionDeadline: input.submissionDeadline!.toISOString() } },
    });
    const members = await tx.eventMembership.findMany({ where: { eventId, role: "PARTICIPANT", user: { isActive: true } }, select: { user: { select: { email: true } } } });
    for (const m of members) {
      await enqueueEmail(tx, { dedupeKey: `competition-extended:${eventId}:${input.submissionDeadline!.toISOString()}:${m.user.email}`, to: m.user.email, subject: event.name + " · Yarışma süresi uzatıldı", text: `Yarışma süresi uzatıldı.\nGerekçe: ${input.reason}\n\nAyrıntılar: ${env().APP_URL}/team` });
    }
  });
}

/**
 * Zamanı gelen temaları açıklar: işçi dakikada bir çağırır. `revealNotifiedAt` koşullu güncellendiği için
 * işçi birden çok kez veya eş zamanlı çalışsa da her katılımcıya tek bildirim gider (dedupeKey de korur).
 */
export async function notifyRevealedThemes(now = new Date()) {
  const due = await db.competition.findMany({
    where: { revealNotifiedAt: null, theme: { not: null }, event: { publishStatus: "PUBLISHED" }, OR: [{ themeRevealAt: { lte: now } }, { themeRevealAt: null, event: { competitionStartsAt: { lte: now } } }] },
    select: { eventId: true },
  });
  let notified = 0;
  for (const { eventId } of due) {
    await db.$transaction(async (tx) => {
      const claimed = await tx.competition.updateMany({ where: { eventId, revealNotifiedAt: null }, data: { revealNotifiedAt: now } });
      if (!claimed.count) return;
      const c = await tx.competition.findUniqueOrThrow({ where: { eventId }, select: { theme: true, event: { select: { name: true } } } });
      const members = await tx.eventMembership.findMany({ where: { eventId, role: { in: ["PARTICIPANT", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY"] }, user: { isActive: true } }, distinct: ["userId"], select: { user: { select: { email: true } } } });
      for (const m of members) await enqueueEmail(tx, { dedupeKey: `theme-revealed:${eventId}:${c.theme}:${m.user.email}`, to: m.user.email, subject: c.event.name + " · Yarışma teması açıklandı", text: `Yarışma teması: ${c.theme}\n\nTakım çalışma alanı: ${env().APP_URL}/team` });
      await writeAudit(tx, { actorId: null, eventId, action: "competition.theme_revealed", entityType: "Competition", entityId: eventId, metadata: { recipients: members.length } });
      notified += 1;
    });
  }
  return notified;
}
