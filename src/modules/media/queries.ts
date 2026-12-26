import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { readImage } from "@/lib/storage";
import { parseLocalDateTime } from "@/utils/datetime";
import { DEFAULT_MEDIA_QUOTA_MB } from "./service";
import { eventRoles, getViewableItem } from "./access";
import type { GalleryFilter } from "./schemas";

const PUBLIC_ITEM: Prisma.MediaItemWhereInput = {
  status: "APPROVED", visibility: "PUBLIC", event: { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } },
  OR: [{ albumId: null }, { album: { visibility: "PUBLIC", isArchived: false } }],
};
const CARD = { id: true, storageKey: true, videoUrl: true, caption: true, createdAt: true, event: { select: { name: true, slug: true } }, album: { select: { title: true } }, _count: { select: { likes: true, comments: { where: { isHidden: false } } } } } as const;

/** Genel galeri: onaylı, herkese açık içerik. */
export const GALLERY_PAGE_SIZE = 24;

export async function getPublicGallery(filters: GalleryFilter) {
  const from = filters.from ? parseLocalDateTime(filters.from + "T00:00") : null;
  const to = filters.to ? parseLocalDateTime(filters.to + "T00:00") : null;
  const createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: new Date(to.getTime() + 86_400_000) } : {}) };
  const where: Prisma.MediaItemWhereInput = { ...PUBLIC_ITEM, ...(filters.event ? { event: { ...(PUBLIC_ITEM.event as object), slug: filters.event } } : {}), ...(filters.album ? { albumId: filters.album } : {}), ...(from || to ? { createdAt } : {}) };
  const total = await db.mediaItem.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / GALLERY_PAGE_SIZE));
  const page = Math.min(filters.page ?? 1, pageCount);
  const [items, events, albums] = await Promise.all([
    db.mediaItem.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * GALLERY_PAGE_SIZE, take: GALLERY_PAGE_SIZE, select: CARD }),
    db.event.findMany({ where: { mediaItems: { some: PUBLIC_ITEM } }, orderBy: { startsAt: "desc" }, select: { slug: true, name: true } }),
    filters.event ? db.mediaAlbum.findMany({ where: { event: { slug: filters.event }, visibility: "PUBLIC", isArchived: false, items: { some: PUBLIC_ITEM } }, orderBy: { sortOrder: "asc" }, select: { id: true, title: true } }) : [],
  ]);
  return { items, events, albums, total, page, pageCount };
}

export async function getEventGalleryPreview(eventId: string) {
  return db.mediaItem.findMany({ where: { ...PUBLIC_ITEM, eventId, storageKey: { not: null } }, orderBy: { createdAt: "desc" }, take: 6, select: CARD });
}

/** Tek içerik: beğeni, yorum, etiket; yetkiye göre etiketleme/moderasyon seçenekleri. */
export async function getMediaItem(actor: Actor | null, itemId: string) {
  const v = await getViewableItem(actor, itemId);
  const canTag = !!actor && v.item.status === "APPROVED" && (v.isOrganizer || v.own);
  const [likes, likedByMe, comments, tags, members, teamTags, teams] = await Promise.all([
    db.mediaLike.count({ where: { itemId } }),
    actor ? db.mediaLike.findUnique({ where: { itemId_userId: { itemId, userId: actor.id } }, select: { id: true } }) : null,
    db.mediaComment.findMany({ where: { itemId, ...(v.isOrganizer ? {} : { isHidden: false }) }, orderBy: { createdAt: "asc" }, select: { id: true, body: true, isHidden: true, createdAt: true, author: { select: { id: true, name: true } } } }),
    db.mediaTag.findMany({ where: { itemId }, select: { user: { select: { id: true, name: true } } } }),
    actor && (v.isOrganizer || v.own) ? db.eventMembership.findMany({ where: { eventId: v.item.eventId, user: { isActive: true } }, distinct: ["userId"], orderBy: { user: { name: "asc" } }, select: { user: { select: { id: true, name: true } } } }) : [],
    db.mediaTeamTag.findMany({ where: { itemId }, orderBy: { team: { number: "asc" } }, select: { team: { select: { id: true, name: true, members: { where: { leftAt: null, userId: actor?.id ?? "00000000-0000-0000-0000-000000000000" }, select: { id: true } } } } } }),
    canTag ? db.team.findMany({ where: { eventId: v.item.eventId, event: { teamsPublishedAt: { not: null } } }, orderBy: { number: "asc" }, select: { id: true, name: true } }) : [],
  ]);
  return {
    item: v.item, likes, likedByMe: !!likedByMe, comments, tags: tags.map((t) => t.user),
    teamTags: teamTags.map(({ team }) => ({ id: team.id, name: team.name, canRemove: canTag || team.members.length > 0 })),
    loggedIn: !!actor, canInteract: !!actor && v.item.status === "APPROVED", canTag, isOrganizer: v.isOrganizer,
    members: members.map((m) => m.user), teams, actorId: actor?.id ?? null,
  };
}

/** Panel: üyesi olunan etkinlikler, yükleme albümleri ve kullanıcının yüklemeleri. */
export async function getMyMedia(actor: Actor) {
  const memberships = await db.eventMembership.findMany({ where: { userId: actor.id, event: { publishStatus: { not: "ARCHIVED" } } }, distinct: ["eventId"], select: { event: { select: { id: true, name: true, mediaAlbums: { where: { isArchived: false }, orderBy: { sortOrder: "asc" }, select: { id: true, title: true } } } } } });
  const uploads = await db.mediaItem.findMany({ where: { uploaderId: actor.id }, orderBy: { createdAt: "desc" }, take: 60, select: { id: true, storageKey: true, videoUrl: true, caption: true, status: true, visibility: true, createdAt: true, event: { select: { name: true } } } });
  return { events: memberships.map((m) => m.event), uploads };
}

export async function getMediaAdmin(actor: Actor, eventId: string) {
  const { isOrganizer } = await eventRoles(actor, eventId);
  if (!isOrganizer) throw new NotFoundError("Etkinlik bulunamadı.");
  const [event, albums, pending, reports, recent, usage] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, slug: true, publishStatus: true, settings: { select: { mediaQuotaMb: true } } } }),
    db.mediaAlbum.findMany({ where: { eventId }, orderBy: [{ isArchived: "asc" }, { sortOrder: "asc" }], include: { _count: { select: { items: true } } } }),
    db.mediaItem.findMany({ where: { eventId, status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { uploader: { select: { name: true } }, album: { select: { title: true } } } }),
    db.mediaReport.findMany({ where: { item: { eventId }, status: "OPEN" }, orderBy: { createdAt: "asc" }, include: { reporter: { select: { name: true } }, comment: { select: { body: true } }, item: { select: { id: true, caption: true, storageKey: true } } } }),
    db.mediaItem.findMany({ where: { eventId, status: { not: "PENDING" } }, orderBy: { createdAt: "desc" }, take: 40, include: { uploader: { select: { name: true } } } }),
    db.mediaItem.aggregate({ where: { eventId }, _sum: { sizeBytes: true } }),
  ]);
  return { event, albums, pending, reports, recent, storage: { usedBytes: usage._sum.sizeBytes ?? 0, quotaBytes: (event.settings?.mediaQuotaMb ?? DEFAULT_MEDIA_QUOTA_MB) * 1024 * 1024 } };
}

/** Büyük ekran duvarı: onaylı, herkese açık ve duvara izinli son içerikler. */
export async function getWall(slug: string) {
  const event = await db.event.findFirst({ where: { slug, publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } }, select: { id: true, name: true, theme: true } });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  const items = await db.mediaItem.findMany({ where: { ...PUBLIC_ITEM, eventId: event.id, showOnWall: true, storageKey: { not: null } }, orderBy: { createdAt: "desc" }, take: 24, select: { id: true, storageKey: true, caption: true, uploader: { select: { name: true } } } });
  return { event, items };
}

export async function getMediaFile(actor: Actor | null, itemId: string) {
  const v = await getViewableItem(actor, itemId);
  if (!v.item.storageKey) throw new NotFoundError("Dosya bulunamadı.");
  return { bytes: await readImage(v.item.storageKey), isPublic: v.isPublic };
}
