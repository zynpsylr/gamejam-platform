import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin, requireEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import type { EventListFilter } from "@/modules/events/schemas";

export const EVENT_PAGE_SIZE = 20;

/** Kullanıcının yönetebileceği etkinlikler: sistem yöneticisi hepsi, organizatör yalnızca kendi etkinlikleri. */
function manageableWhere(actor: Actor): Prisma.EventWhereInput {
  return isSystemAdmin(actor) ? {} : { memberships: { some: { userId: actor.id, role: "ORGANIZER" } } };
}

export async function listManageableEvents(actor: Actor, filter: EventListFilter) {
  const where: Prisma.EventWhereInput = {
    AND: [
      manageableWhere(actor),
      filter.status ? { publishStatus: filter.status } : {},
      filter.q
        ? { OR: [{ name: { contains: filter.q, mode: "insensitive" } }, { slug: { contains: filter.q, mode: "insensitive" } }] }
        : {},
    ],
  };
  const [total, rows] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: [{ year: "desc" }, { createdAt: "desc" }],
      skip: (filter.page - 1) * EVENT_PAGE_SIZE,
      take: EVENT_PAGE_SIZE,
      select: { id: true, name: true, year: true, slug: true, publishStatus: true, phase: true, startsAt: true, endsAt: true },
    }),
  ]);
  return { rows, total, page: filter.page, pageCount: Math.max(1, Math.ceil(total / EVENT_PAGE_SIZE)) };
}

export async function listEventOptions(actor: Actor) {
  return db.event.findMany({
    where: manageableWhere(actor),
    orderBy: [{ year: "desc" }, { name: "asc" }],
    select: { id: true, name: true, year: true },
  });
}

/** Yönetim ekranı için tek etkinlik. Yetkisizse NotFoundError (varlık sızdırılmaz). */
export async function getManageableEvent(actor: Actor, eventId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: {
      settings: true,
      theme: true,
      faqs: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      memberships: {
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
        include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
      },
      copiedFrom: { select: { id: true, name: true, year: true } },
    },
  });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  return event;
}

export async function listRecentEventAudit(actor: Actor, eventId: string, take = 15) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  return db.auditLog.findMany({
    where: { eventId },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, action: true, createdAt: true, metadata: true, actor: { select: { name: true } } },
  });
}

export async function getAdminOverview(actor: Actor) {
  const where = manageableWhere(actor);
  const [byStatus, upcoming] = await Promise.all([
    db.event.groupBy({ by: ["publishStatus"], where, _count: { _all: true } }),
    db.event.findMany({
      where: { AND: [where, { publishStatus: "PUBLISHED" }] },
      orderBy: [{ startsAt: "asc" }],
      take: 5,
      select: { id: true, name: true, year: true, phase: true, startsAt: true },
    }),
  ]);
  const counts = { DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 };
  for (const row of byStatus) counts[row.publishStatus] = row._count._all;
  const userCount = isSystemAdmin(actor) ? await db.user.count({ where: { isActive: true } }) : null;
  return { counts, upcoming, userCount };
}

/** Herkese açık: yayındaki etkinlikler (kişisel veri içermez). */
export async function listPublishedEvents() {
  return db.event.findMany({
    where: { publishStatus: "PUBLISHED" },
    orderBy: [{ startsAt: "asc" }],
    select: {
      id: true,
      name: true,
      year: true,
      summary: true,
      location: true,
      phase: true,
      startsAt: true,
      endsAt: true,
      applicationOpensAt: true,
      applicationClosesAt: true,
      theme: { select: { primaryColor: true, accentColor: true } },
    },
  });
}

/** Kullanıcının kendi etkinlik rolleri (panel). */
export async function listMyMemberships(actor: Actor) {
  return db.eventMembership.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      role: true,
      event: { select: { id: true, name: true, year: true, phase: true, publishStatus: true, startsAt: true, endsAt: true } },
    },
  });
}

/**
 * Herkese açık iletişim bilgisi: yayındaki en güncel etkinliğin ayarlarına girilmiş iletişim e-postası/telefonu.
 * Değer girilmemişse null döner; arayüz uydurma bilgi göstermez.
 */
export async function getPublicContact() {
  const settings = await db.eventSettings.findFirst({
    where: { event: { publishStatus: "PUBLISHED" }, OR: [{ contactEmail: { not: null } }, { contactPhone: { not: null } }] },
    orderBy: { event: { publishedAt: "desc" } },
    select: { contactEmail: true, contactPhone: true },
  });
  return settings;
}
