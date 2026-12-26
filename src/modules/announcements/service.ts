import "server-only";
import { db, type DbTx } from "@/lib/db";
import { type Actor, requireSystemAdmin } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { unknownPlaceholders } from "@/config/email-templates";
import type { AnnouncementAudience, Role } from "@/generated/prisma/enums";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { createNotification, enqueueTemplatedEmail } from "@/modules/notifications/service";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { applicationUrl } from "@/modules/applications/access";
import { formatDateTime } from "@/utils/format";
import { announcementSchema, emailTemplateSchema } from "./schemas";

/** Hedef kitle → etkinlik rolleri. PUBLIC ve EVENT_MEMBERS tüm etkinlik rollerine gider. */
export const AUDIENCE_ROLES: Record<AnnouncementAudience, Role[] | null> = {
  PUBLIC: null, EVENT_MEMBERS: null, PARTICIPANTS: ["PARTICIPANT"], STAFF: ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR"], JURY: ["JURY"],
};
export function audiencesForRoles(roles: Role[]): AnnouncementAudience[] {
  return (Object.keys(AUDIENCE_ROLES) as AnnouncementAudience[]).filter((a) => { const r = AUDIENCE_ROLES[a]; return !r || r.some((x) => roles.includes(x)); });
}

async function loadAnnouncement(actor: Actor, id: string) {
  const a = await db.announcement.findUnique({ where: { id } });
  if (!a) throw new NotFoundError("Duyuru bulunamadı.");
  await requireEventOrganizer(actor, a.eventId);
  return a;
}

export async function saveAnnouncement(actor: Actor, eventId: string, id: string | null, raw: unknown, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = announcementSchema.parse(raw);
  if (input.publishAt && input.publishAt <= now) throw new ValidationError("Zamanlama ileri bir tarih olmalı. Hemen yayınlamak için kaydedip “Şimdi yayınla”yı kullanın.", { publishAt: ["İleri bir tarih girin."] });
  const status = input.publishAt ? "SCHEDULED" : "DRAFT";
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (!id) {
      const created = await tx.announcement.create({ data: { eventId, ...input, status, createdById: actor.id } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "announcement.created", entityType: "Announcement", entityId: created.id, metadata: { status } });
      return created;
    }
    const changed = await tx.announcement.updateMany({ where: { id, eventId, version, status: { in: ["DRAFT", "SCHEDULED"] } }, data: { ...input, status, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Duyuru yayınlanmış, arşivlenmiş veya başka biri tarafından değiştirilmiş. Sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "announcement.updated", entityType: "Announcement", entityId: id, metadata: { status } });
  });
}

/** Duyuruyu hedef kitleye ulaştırır: her alıcıya uygulama içi bildirim, istenirse şablonlu e-posta. dedupeKey ile tekrar güvenli. */
async function deliver(tx: DbTx, a: { id: string; eventId: string; title: string; body: string; audience: AnnouncementAudience; sendEmail: boolean }) {
  const roles = AUDIENCE_ROLES[a.audience];
  const [event, members] = await Promise.all([
    tx.event.findUniqueOrThrow({ where: { id: a.eventId }, select: { name: true, slug: true } }),
    tx.eventMembership.findMany({ where: { eventId: a.eventId, ...(roles ? { role: { in: roles } } : {}), user: { isActive: true } }, distinct: ["userId"], select: { user: { select: { id: true, email: true } } } }),
  ]);
  const link = a.audience === "PUBLIC" ? `/events/${event.slug}#duyurular` : "/notifications";
  for (const { user } of members) {
    const dedupeKey = `announcement:${a.id}:${user.email}`;
    if (a.sendEmail) await enqueueTemplatedEmail(tx, "announcement", { dedupeKey, to: user.email, vars: { etkinlik: event.name, baslik: a.title, metin: a.body, baglanti: env().APP_URL + link } });
    else await createNotification(tx, { userId: user.id, dedupeKey, title: `${event.name} · ${a.title}`, body: a.body, link });
  }
  return members.length;
}

export async function publishAnnouncementNow(actor: Actor, id: string) {
  const a = await loadAnnouncement(actor, id);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, a.eventId);
    const changed = await tx.announcement.updateMany({ where: { id, status: { in: ["DRAFT", "SCHEDULED"] } }, data: { status: "PUBLISHED", publishedAt: new Date(), version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Duyuru zaten yayınlanmış veya arşivlenmiş.");
    const recipients = await deliver(tx, a);
    await writeAudit(tx, { actorId: actor.id, eventId: a.eventId, action: "announcement.published", entityType: "Announcement", entityId: id, metadata: { recipients, email: a.sendEmail } });
    return { recipients };
  });
}

export async function archiveAnnouncement(actor: Actor, id: string) {
  const a = await loadAnnouncement(actor, id);
  await db.$transaction(async (tx) => {
    const changed = await tx.announcement.updateMany({ where: { id, status: { not: "ARCHIVED" } }, data: { status: "ARCHIVED", version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Duyuru zaten arşivlenmiş.");
    await writeAudit(tx, { actorId: actor.id, eventId: a.eventId, action: "announcement.archived", entityType: "Announcement", entityId: id });
  });
}

/** İşçi: zamanı gelen duyuruları yayınlar. Koşullu güncelleme sayesinde eş zamanlı işçilerde tek teslim. */
export async function publishDueAnnouncements(now = new Date()) {
  const due = await db.announcement.findMany({ where: { status: "SCHEDULED", publishAt: { lte: now }, event: { publishStatus: { not: "ARCHIVED" } } }, take: 20 });
  let published = 0;
  for (const a of due) {
    await db.$transaction(async (tx) => {
      const claimed = await tx.announcement.updateMany({ where: { id: a.id, status: "SCHEDULED" }, data: { status: "PUBLISHED", publishedAt: now, version: { increment: 1 } } });
      if (!claimed.count) return;
      const recipients = await deliver(tx, a);
      await writeAudit(tx, { actorId: null, eventId: a.eventId, action: "announcement.published_scheduled", entityType: "Announcement", entityId: a.id, metadata: { recipients } });
      published += 1;
    });
  }
  return published;
}

/**
 * İşçi: son 24 saate giren işler için hatırlatma. Teslim etmemiş takımlar, bekleyen değerlendirmesi olan jüri, yanıtlanmamış katılım
 * davetleri, başvurusunu hâlâ düzenleyebilen adaylar ve yaklaşan eğitimin katılımcı/eğitmenleri. dedupeKey ile her hatırlatma bir kez gider.
 */
export async function sendScheduledReminders(now = new Date()) {
  const soon = new Date(now.getTime() + 24 * 3_600_000);
  let sent = 0;
  const submissionEvents = await db.event.findMany({ where: { publishStatus: "PUBLISHED", OR: [{ submissionDeadline: { gt: now, lte: soon } }, { submissionDeadline: null, competitionEndsAt: { gt: now, lte: soon } }] }, select: { id: true, name: true, submissionDeadline: true, competitionEndsAt: true } });
  for (const e of submissionEvents) {
    const deadline = (e.submissionDeadline ?? e.competitionEndsAt)!;
    const members = await db.teamMember.findMany({ where: { eventId: e.id, leftAt: null, team: { OR: [{ game: null }, { game: { submittedAt: null } }] } }, select: { teamId: true, user: { select: { email: true } } } });
    await db.$transaction(async (tx) => {
      for (const m of members) { await enqueueTemplatedEmail(tx, "submission-reminder", { dedupeKey: `submission-reminder:${e.id}:${deadline.toISOString()}:${m.user.email}`, to: m.user.email, vars: { etkinlik: e.name, son_tarih: formatDateTime(deadline), baglanti: `${env().APP_URL}/team/${m.teamId}/game` } }); sent += 1; }
    });
  }
  const juryEvents = await db.event.findMany({ where: { publishStatus: "PUBLISHED", resultsPublishedAt: null, juryStartsAt: { lte: now }, juryEndsAt: { gt: now, lte: soon } }, select: { id: true, name: true, juryEndsAt: true } });
  for (const e of juryEvents) {
    const pending = await db.juryAssignment.groupBy({ by: ["juryId"], where: { eventId: e.id, isActive: true, OR: [{ evaluation: null }, { evaluation: { status: "DRAFT" } }] }, _count: true });
    if (!pending.length) continue;
    const users = await db.user.findMany({ where: { id: { in: pending.map((p) => p.juryId) }, isActive: true }, select: { id: true, email: true } });
    await db.$transaction(async (tx) => {
      for (const u of users) { await enqueueTemplatedEmail(tx, "jury-reminder", { dedupeKey: `jury-reminder:${e.id}:${e.juryEndsAt!.toISOString()}:${u.email}`, to: u.email, vars: { etkinlik: e.name, bekleyen: String(pending.find((p) => p.juryId === u.id)!._count), son_tarih: formatDateTime(e.juryEndsAt), baglanti: `${env().APP_URL}/jury` } }); sent += 1; }
    });
  }
  const invitations = await db.admission.findMany({ where: { status: "INVITED", responseDeadline: { gt: now, lte: soon }, event: { publishStatus: "PUBLISHED" } }, select: { id: true, responseDeadline: true, event: { select: { name: true, slug: true } }, application: { select: { email: true } } } });
  const applications = await db.application.findMany({ where: { status: "SUBMITTED", event: { publishStatus: "PUBLISHED", phase: "APPLICATION", applicationClosesAt: { gt: now, lte: soon } } }, select: { id: true, email: true, event: { select: { name: true, slug: true, applicationClosesAt: true } } } });
  const trainings = await db.training.findMany({ where: { status: "SCHEDULED", startsAt: { gt: now, lte: soon }, event: { publishStatus: "PUBLISHED" } }, select: { id: true, title: true, location: true, startsAt: true, event: { select: { id: true, name: true } }, instructors: { select: { user: { select: { email: true, isActive: true } } } } } });
  await db.$transaction(async (tx) => {
    for (const i of invitations) { await enqueueTemplatedEmail(tx, "admission-reminder", { dedupeKey: `admission-reminder:${i.id}:${i.responseDeadline.toISOString()}`, to: i.application.email, vars: { etkinlik: i.event.name, son_tarih: formatDateTime(i.responseDeadline), baglanti: applicationUrl(i.event.slug) } }); sent += 1; }
    for (const a of applications) { await enqueueTemplatedEmail(tx, "application-reminder", { dedupeKey: `application-reminder:${a.id}:${a.event.applicationClosesAt!.toISOString()}`, to: a.email, vars: { etkinlik: a.event.name, son_tarih: formatDateTime(a.event.applicationClosesAt), baglanti: applicationUrl(a.event.slug) } }); sent += 1; }
    for (const t of trainings) {
      const participants = await tx.eventMembership.findMany({ where: { eventId: t.event.id, role: "PARTICIPANT", user: { isActive: true } }, select: { user: { select: { email: true } } } });
      const recipients = new Set([...participants.map((p) => p.user.email), ...t.instructors.filter((i) => i.user.isActive).map((i) => i.user.email)]);
      for (const to of recipients) { await enqueueTemplatedEmail(tx, "training-reminder", { dedupeKey: `training-reminder:${t.id}:${t.startsAt.toISOString()}:${to}`, to, vars: { etkinlik: t.event.name, egitim: t.title, baslangic: formatDateTime(t.startsAt), konum: t.location ?? "Belirlenmedi", baglanti: `${env().APP_URL}/trainings/${t.id}` } }); sent += 1; }
    }
  }, { timeout: 30_000 });
  return sent;
}

// ── Bildirimler ────────────────────────────────────────────────────────────
export async function markNotificationRead(actor: Actor, id: string) {
  await db.notification.updateMany({ where: { id, userId: actor.id, readAt: null }, data: { readAt: new Date() } });
}
export async function markAllNotificationsRead(actor: Actor) {
  const r = await db.notification.updateMany({ where: { userId: actor.id, readAt: null }, data: { readAt: new Date() } });
  return { count: r.count };
}

// ── E-posta şablonları (sistem yöneticisi) ─────────────────────────────────
export async function saveEmailTemplate(actor: Actor, raw: unknown) {
  requireSystemAdmin(actor);
  const input = emailTemplateSchema.parse(raw);
  const unknown = [...unknownPlaceholders(input.key, input.subject), ...unknownPlaceholders(input.key, input.body)];
  if (unknown.length) throw new ValidationError(`Bu şablonda kullanılamayan yer tutucu: ${[...new Set(unknown)].map((u) => `{{${u}}}`).join(", ")}`);
  await db.$transaction(async (tx) => {
    await tx.emailTemplate.upsert({ where: { key: input.key }, update: { subject: input.subject, body: input.body, updatedById: actor.id }, create: { ...input, updatedById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, action: "email_template.updated", entityType: "EmailTemplate", entityId: null, metadata: { key: input.key } });
  });
}
export async function resetEmailTemplate(actor: Actor, key: string) {
  requireSystemAdmin(actor);
  const { key: valid } = emailTemplateSchema.pick({ key: true }).parse({ key });
  await db.$transaction(async (tx) => {
    await tx.emailTemplate.deleteMany({ where: { key: valid } });
    await writeAudit(tx, { actorId: actor.id, action: "email_template.reset", entityType: "EmailTemplate", entityId: null, metadata: { key: valid } });
  });
}

// ── E-posta kuyruğu (sistem yöneticisi) ────────────────────────────────────
/** Kalıcı olarak başarısız olan e-postaları yeniden kuyruğa alır; worker bir sonraki turda tekrar dener. */
export async function retryFailedEmails(actor: Actor) {
  requireSystemAdmin(actor);
  return db.$transaction(async (tx) => {
    const r = await tx.emailOutbox.updateMany({ where: { status: "FAILED" }, data: { status: "PENDING", attempts: 0, availableAt: new Date(), lastError: null } });
    await writeAudit(tx, { actorId: actor.id, action: "email.retry_failed", entityType: "EmailOutbox", entityId: null, metadata: { count: r.count } });
    return { count: r.count };
  });
}
