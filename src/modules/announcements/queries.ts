import "server-only";
import { db } from "@/lib/db";
import { type Actor, requireSystemAdmin } from "@/lib/authorization";
import { EMAIL_TEMPLATES, type EmailTemplateKey } from "@/config/email-templates";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { audiencesForRoles } from "./service";

export async function getEventAnnouncementsAdmin(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const [event, announcements] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true } }),
    db.announcement.findMany({ where: { eventId }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], include: { createdBy: { select: { name: true } } } }),
  ]);
  return { event, announcements };
}

/** Kullanıcının bildirimleri ve üyesi olduğu etkinliklerde rolüne uygun yayınlanmış duyurular. */
export async function getMyInbox(actor: Actor) {
  const [notifications, unread, memberships] = await Promise.all([
    db.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.notification.count({ where: { userId: actor.id, readAt: null } }),
    db.eventMembership.findMany({ where: { userId: actor.id }, select: { eventId: true, role: true } }),
  ]);
  const byEvent = new Map<string, Parameters<typeof audiencesForRoles>[0]>();
  for (const m of memberships) byEvent.set(m.eventId, [...(byEvent.get(m.eventId) ?? []), m.role]);
  const announcements = byEvent.size
    ? await db.announcement.findMany({
        where: { status: "PUBLISHED", OR: [...byEvent].map(([eventId, roles]) => ({ eventId, audience: { in: audiencesForRoles(roles) } })) },
        orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }], take: 50,
        select: { id: true, title: true, body: true, pinned: true, publishedAt: true, event: { select: { name: true } } },
      })
    : [];
  return { notifications, unread, announcements };
}

/** Üst çubuktaki zil: okunmamış sayısı ve son bildirimler. */
export async function getNotificationPreview(actor: Actor) {
  const [unread, items] = await Promise.all([
    db.notification.count({ where: { userId: actor.id, readAt: null } }),
    db.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true } }),
  ]);
  return { unread, items };
}

export async function getPublicAnnouncements(eventId: string) {
  return db.announcement.findMany({ where: { eventId, status: "PUBLISHED", audience: "PUBLIC", event: { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } } }, orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }], take: 10, select: { id: true, title: true, body: true, pinned: true, publishedAt: true } });
}

export async function getEmailTemplates(actor: Actor) {
  requireSystemAdmin(actor);
  const overrides = await db.emailTemplate.findMany({ include: { updatedBy: { select: { name: true } } } });
  return (Object.keys(EMAIL_TEMPLATES) as EmailTemplateKey[]).map((key) => {
    const o = overrides.find((x) => x.key === key);
    const d = EMAIL_TEMPLATES[key];
    return { key, label: d.label, vars: d.vars, subject: o?.subject ?? d.subject, body: o?.body ?? d.body, customized: !!o, updatedAt: o?.updatedAt ?? null, updatedBy: o?.updatedBy?.name ?? null };
  });
}

/** E-posta kuyruğu durumu: duruma göre sayılar ve son başarısız gönderimler (sistem yöneticisi). */
export async function getEmailQueueStatus(actor: Actor) {
  requireSystemAdmin(actor);
  const [groups, failed] = await Promise.all([
    db.emailOutbox.groupBy({ by: ["status"], _count: { _all: true } }),
    db.emailOutbox.findMany({ where: { status: "FAILED" }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, to: true, subject: true, attempts: true, lastError: true, createdAt: true } }),
  ]);
  const counts = Object.fromEntries(groups.map((g) => [g.status, g._count._all])) as Partial<Record<"PENDING" | "PROCESSING" | "SENT" | "DEVELOPMENT_LOGGED" | "FAILED", number>>;
  return { counts, failed };
}
