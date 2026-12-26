import "server-only";
import { archiveReadiness } from "./archive";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin, requireEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import type { EventListFilter, PublicEventFilter } from "@/modules/events/schemas";
import { isPastEvent, selectFeaturedEvent } from "@/modules/events/public";
import { PUBLIC_TEAM_ROLES } from "@/config/roles";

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

/** Arşivlemeye hazırlık listesi (organizatör). */
export async function getArchiveReadiness(actor: Actor, eventId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  return archiveReadiness(eventId);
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

// ---------------------------------------------------------------------------
// Herkese açık ana sayfa
// Yalnızca yayındaki (PUBLISHED) ve arşivlenmiş (ARCHIVED) etkinlikler okunur; taslaklar hiçbir zaman dönmez.
// Seçilen alanlar herkese açık bilgilerdir: e-posta, kullanıcı kimliği gibi kişisel veriler seçilmez.
// ---------------------------------------------------------------------------

const PUBLIC_THEME_SELECT = {
  primaryColor: true,
  secondaryColor: true,
  accentColor: true,
  backgroundColor: true,
  surfaceColor: true,
  textColor: true,
  displayFont: true,
  mascotImageUrl: true,
  logoUrl: true,
  coverImageUrl: true,
  homeSections: true,
} as const;

const PUBLIC_EVENT_CARD_SELECT = {
  applicationSettings: { select: { isEnabled: true } },
  id: true,
  slug: true,
  name: true,
  year: true,
  summary: true,
  publishStatus: true,
  phase: true,
  applicationOpensAt: true,
  applicationClosesAt: true,
  startsAt: true,
  endsAt: true,
  theme: { select: PUBLIC_THEME_SELECT },
} as const;

const PAST_EVENT_LIMIT = 6;

export async function getHomePageData(now: Date) {
  const visible = await db.event.findMany({
    where: { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } },
    orderBy: [{ startsAt: "desc" }, { id: "asc" }],
    select: PUBLIC_EVENT_CARD_SELECT,
  });

  const published = visible.filter((e) => e.publishStatus === "PUBLISHED");
  const featuredCard = selectFeaturedEvent(published, now);
  const others = visible.filter((e) => e.id !== featuredCard?.id);
  const past = others.filter((e) => isPastEvent(e, now)).slice(0, PAST_EVENT_LIMIT);
  const current = others.filter((e) => !isPastEvent(e, now)).sort((a, b) => (a.startsAt?.getTime() ?? 0) - (b.startsAt?.getTime() ?? 0));

  const featured = featuredCard
    ? await db.event.findUnique({
        where: { id: featuredCard.id },
        select: {
          ...PUBLIC_EVENT_CARD_SELECT,
          description: true,
          location: true,
          settings: { select: { programmerQuota: true, designerQuota: true } },
          faqs: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, question: true, answer: true } },
          memberships: {
            where: { isPublic: true, role: { in: [...PUBLIC_TEAM_ROLES] }, user: { isActive: true } },
            orderBy: [{ role: "asc" }, { createdAt: "asc" }],
            select: { id: true, role: true, user: { select: { id: true, name: true, image: true } } },
          },
        },
      })
    : null;

  return { featured, current, past };
}

export type HomePageData = Awaited<ReturnType<typeof getHomePageData>>;
export type FeaturedEvent = NonNullable<HomePageData["featured"]>;
export type PublicEventCard = HomePageData["past"][number];

// ---------------------------------------------------------------------------
// Herkese açık etkinlik listesi / arşiv ve etkinlik detayı
// ---------------------------------------------------------------------------

export const PUBLIC_EVENT_PAGE_SIZE = 12;
const PUBLIC_VISIBLE = { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } } satisfies Prisma.EventWhereInput;

/** Geçmiş etkinlik tanımı public.ts → isPastEvent ile aynıdır (sunucu tarafı filtre). */
function pastWhere(now: Date): Prisma.EventWhereInput {
  return { OR: [{ publishStatus: "ARCHIVED" }, { phase: "COMPLETED" }, { endsAt: { lte: now } }] };
}
function currentWhere(now: Date): Prisma.EventWhereInput {
  return { publishStatus: "PUBLISHED", phase: { not: "COMPLETED" }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] };
}

export async function listPublicEvents(filter: PublicEventFilter, now: Date) {
  const where: Prisma.EventWhereInput = {
    AND: [
      PUBLIC_VISIBLE,
      filter.when === "past" ? pastWhere(now) : filter.when === "current" ? currentWhere(now) : {},
      filter.year ? { year: filter.year } : {},
      filter.q ? { OR: [{ name: { contains: filter.q, mode: "insensitive" } }, { summary: { contains: filter.q, mode: "insensitive" } }, { location: { contains: filter.q, mode: "insensitive" } }] } : {},
    ],
  };
  const [total, rows, years] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: [{ startsAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
      skip: (filter.page - 1) * PUBLIC_EVENT_PAGE_SIZE,
      take: PUBLIC_EVENT_PAGE_SIZE,
      select: { ...PUBLIC_EVENT_CARD_SELECT, location: true },
    }),
    db.event.findMany({ where: PUBLIC_VISIBLE, distinct: ["year"], orderBy: { year: "desc" }, select: { year: true } }),
  ]);
  return { rows, total, page: filter.page, pageCount: Math.max(1, Math.ceil(total / PUBLIC_EVENT_PAGE_SIZE)), years: years.map((y) => y.year) };
}

const PUBLIC_EVENT_DETAIL_SELECT = {
  ...PUBLIC_EVENT_CARD_SELECT,
  description: true,
  location: true,
  settings: { select: { programmerQuota: true, designerQuota: true, contactEmail: true, contactPhone: true } },
  faqs: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, question: true, answer: true } },
  memberships: {
    where: { isPublic: true, role: { in: [...PUBLIC_TEAM_ROLES] }, user: { isActive: true } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true, role: true, user: { select: { id: true, name: true, image: true } } },
  },
} satisfies Prisma.EventSelect;

/**
 * Taslak etkinliğin ön izlemesi: ziyaretçinin yayından sonra göreceği alanlarla aynı seçim, yalnızca etkinliğin
 * organizatörüne ve sistem yöneticisine. Taslak değilse ya da yetki yoksa bulunamadı döner.
 */
export async function getDraftEventPreview(actor: Actor, slug: string) {
  const event = await db.event.findFirst({ where: { slug, publishStatus: "DRAFT" }, select: PUBLIC_EVENT_DETAIL_SELECT });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  await requireEventRole(actor, event.id, ["ORGANIZER"]);
  const [trainings, sponsors] = await Promise.all([
    db.training.findMany({ where: { eventId: event.id, status: { not: "CANCELLED" } }, orderBy: { startsAt: "asc" }, select: publicTrainingSelect(event.id) }),
    db.sponsor.findMany({ where: { eventId: event.id, isActive: true, isPublic: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, tier: true, websiteUrl: true } }),
  ]);
  return { event, program: { trainings }, sponsors: sponsors.map((s) => ({ ...s, logoKey: null })) };
}

const publicTrainingSelect = (eventId: string) =>
  ({ id: true, title: true, startsAt: true, endsAt: true, location: true, instructors: { where: { user: { eventMemberships: { some: { eventId, isPublic: true } } } }, select: { user: { select: { name: true } } } } }) satisfies Prisma.TrainingSelect;

/** Etkinlik detay sayfası: yalnızca yayındaki/arşivlenmiş etkinlik ve herkese açık alanlar. Taslak bulunamadı sayılır. */
export async function getPublicEvent(slug: string) {
  const event = await db.event.findFirst({ where: { slug, ...PUBLIC_VISIBLE }, select: PUBLIC_EVENT_DETAIL_SELECT });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  return event;
}
export type PublicEventDetail = Awaited<ReturnType<typeof getPublicEvent>>;

/** Etkinlik detayındaki program: iptal edilmemiş eğitimler, yalnızca herkese açık bilgiler. */
export async function getPublicEventProgram(eventId: string) {
  return { trainings: await db.training.findMany({ where: { eventId, event: PUBLIC_VISIBLE, status: { not: "CANCELLED" } }, orderBy: { startsAt: "asc" }, select: publicTrainingSelect(eventId) }) };
}

/**
 * Tamamlanmış/arşivlenmiş etkinliğin genel özeti: toplu sayılar ve yayınlanmış takımlar (yalnızca takım adı, üye sayısı ve yayındaki oyun).
 * Kişi adı olarak yalnızca gösterim izni vermiş jüri üyelerini döndürür; iletişim bilgisi döndürmez.
 */
export async function getPublicEventArchive(eventId: string) {
  const event = await db.event.findFirst({ where: { id: eventId, publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } }, select: { teamsPublishedAt: true } });
  if (!event) return null;
  const teamsPublished = !!event.teamsPublishedAt;
  const [participants, trainings, submitted, awards, photos, teams, jury] = await Promise.all([
    db.eventMembership.count({ where: { eventId, role: "PARTICIPANT" } }),
    db.training.findMany({ where: { eventId, status: { not: "CANCELLED" } }, select: { startsAt: true, endsAt: true } }),
    db.game.count({ where: { eventId, finalVersionId: { not: null } } }),
    db.award.count({ where: { eventId, isActive: true, gameId: { not: null }, event: { resultsPublishedAt: { not: null } } } }),
    db.mediaItem.count({ where: { eventId, status: "APPROVED", visibility: "PUBLIC" } }),
    teamsPublished
      ? db.team.findMany({ where: { eventId }, orderBy: { number: "asc" }, select: { id: true, number: true, name: true, _count: { select: { members: { where: { leftAt: null } } } }, game: { select: { id: true, title: true, publishStatus: true, finalVersionId: true } } } })
      : Promise.resolve([]),
    // Jüri adı yalnızca izin verdiyse ve sonuçlar yayınlandıysa görünür (değerlendirme sürerken jüriye baskı yapılmasın).
    db.eventMembership.findMany({ where: { eventId, role: "JURY", isPublic: true, user: { isActive: true }, event: { resultsPublishedAt: { not: null } } }, orderBy: { user: { name: "asc" } }, select: { id: true, user: { select: { name: true } } } }),
  ]);
  const trainingMinutes = trainings.reduce((sum, t) => sum + Math.max(0, Math.round((t.endsAt.getTime() - t.startsAt.getTime()) / 60000)), 0);
  return {
    stats: { participants, teams: teamsPublished ? teams.length : 0, trainings: trainings.length, trainingHours: Math.round(trainingMinutes / 6) / 10, submitted, awards, photos },
    jury: jury.map((j) => ({ id: j.id, name: j.user.name })),
    teams: teams.map((t) => ({ id: t.id, number: t.number, name: t.name, members: t._count.members, game: t.game && t.game.publishStatus === "APPROVED" && t.game.finalVersionId ? { id: t.game.id, title: t.game.title } : null })),
  };
}
