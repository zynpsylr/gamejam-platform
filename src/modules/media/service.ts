import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { discardImage, storeSizedImage } from "@/lib/storage";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { createNotification } from "@/modules/notifications/service";
import { eventRoles, getViewableItem } from "./access";
import { albumSchema, commentSchema, mediaUploadSchema, moderationSchema, reportSchema, resolveSchema } from "./schemas";

const MAX_PENDING_PER_USER = 50;
export const DEFAULT_MEDIA_QUOTA_MB = 2048;

async function requireOrganizer(actor: Actor, eventId: string) {
  const r = await eventRoles(actor, eventId);
  if (!r.isOrganizer) throw new NotFoundError("Etkinlik bulunamadı.");
}
async function editableEvent(eventId: string) {
  const event = await db.event.findUnique({ where: { id: eventId }, select: { publishStatus: true } });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinliğe içerik eklenemez.");
}

export async function saveAlbum(actor: Actor, eventId: string, albumId: string | null, raw: unknown) {
  await requireOrganizer(actor, eventId);
  const input = albumSchema.parse(raw);
  return db.$transaction(async (tx) => {
    if (!albumId) {
      const album = await tx.mediaAlbum.create({ data: { eventId, ...input } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "media.album_created", entityType: "MediaAlbum", entityId: album.id });
      return album;
    }
    const changed = await tx.mediaAlbum.updateMany({ where: { id: albumId, eventId }, data: input });
    if (!changed.count) throw new NotFoundError("Albüm bulunamadı.");
    await writeAudit(tx, { actorId: actor.id, eventId, action: "media.album_updated", entityType: "MediaAlbum", entityId: albumId });
  });
}

/** Etkinlik üyesi fotoğraf veya video bağlantısı ekler. Organizatörün içeriği onaylı, diğerleri onay bekler. */
export async function uploadMedia(actor: Actor, eventId: string, file: File | null, raw: unknown) {
  const roles = await eventRoles(actor, eventId);
  if (!roles.isMember) throw new NotFoundError("Etkinlik bulunamadı.");
  await editableEvent(eventId);
  const input = mediaUploadSchema.parse(raw);
  if (!!file === !!input.videoUrl) throw new ValidationError("Bir fotoğraf seçin veya bir video bağlantısı girin (ikisi birden değil).");
  if (input.albumId && !(await db.mediaAlbum.findFirst({ where: { id: input.albumId, eventId, isArchived: false }, select: { id: true } }))) throw new NotFoundError("Albüm bulunamadı.");
  if (!roles.isOrganizer && (await db.mediaItem.count({ where: { eventId, uploaderId: actor.id, status: "PENDING" } })) >= MAX_PENDING_PER_USER) throw new ConflictError("Onay bekleyen içerik sınırına ulaştınız. Organizatör inceledikten sonra yeniden deneyin.");
  const stored = file ? await storeSizedImage(file) : null;
  const storageKey = stored?.key ?? null;
  try {
    return await db.$transaction(async (tx) => {
      // Etkinlik satırı kilitliyken toplam hesaplanır; eş zamanlı yüklemeler kotayı birlikte aşamaz.
      const event = await lockEditableEvent(tx, eventId);
      if (stored) {
        const quotaMb = event.settings?.mediaQuotaMb ?? DEFAULT_MEDIA_QUOTA_MB;
        const { _sum } = await tx.mediaItem.aggregate({ where: { eventId }, _sum: { sizeBytes: true } });
        if ((_sum.sizeBytes ?? 0) + stored.size > quotaMb * 1024 * 1024) throw new ConflictError("Etkinliğin medya depolama kotası doldu. Organizatörle iletişime geçin.");
      }
      const item = await tx.mediaItem.create({ data: { eventId, uploaderId: actor.id, storageKey, sizeBytes: stored?.size ?? 0, ...input, status: roles.isOrganizer ? "APPROVED" : "PENDING", moderatedAt: roles.isOrganizer ? new Date() : null } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "media.uploaded", entityType: "MediaItem", entityId: item.id, metadata: { kind: storageKey ? "photo" : "video", status: item.status } });
      return item;
    });
  } catch (error) {
    if (storageKey) await discardImage(storageKey);
    throw error;
  }
}

export async function moderateMedia(actor: Actor, itemId: string, raw: unknown) {
  const item = await db.mediaItem.findUnique({ where: { id: itemId }, select: { eventId: true, status: true, uploaderId: true } });
  if (!item) throw new NotFoundError("İçerik bulunamadı.");
  await requireOrganizer(actor, item.eventId);
  const input = moderationSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await tx.mediaItem.update({ where: { id: itemId }, data: { ...input, moderatedAt: new Date() } });
    await writeAudit(tx, { actorId: actor.id, eventId: item.eventId, action: "media.moderated", entityType: "MediaItem", entityId: itemId, metadata: { from: item.status, to: input.status, showOnWall: input.showOnWall } });
    if (item.status === "PENDING" && input.status === "APPROVED" && item.uploaderId) await createNotification(tx, { userId: item.uploaderId, dedupeKey: `media-approved:${itemId}`, title: "Paylaşımın galeride yayınlandı", body: "Yüklediğin içerik organizatör tarafından onaylandı.", link: `/gallery/${itemId}` });
  });
}

/** Beğeni, yorum, etiket ve bildirim yalnızca içeriği görebilen giriş yapmış kullanıcıya; onaylanmamış içerikte etkileşim yok. */
async function interactable(actor: Actor, itemId: string) {
  const v = await getViewableItem(actor, itemId);
  if (v.item.status !== "APPROVED") throw new ConflictError("Onaylanmamış içerikle etkileşim kurulamaz.");
  return v;
}

export async function toggleLike(actor: Actor, itemId: string) {
  await interactable(actor, itemId);
  const existing = await db.mediaLike.findUnique({ where: { itemId_userId: { itemId, userId: actor.id } } });
  if (existing) await db.mediaLike.delete({ where: { id: existing.id } });
  else await db.mediaLike.create({ data: { itemId, userId: actor.id } }).catch((e) => { if (e?.code !== "P2002") throw e; });
  return { liked: !existing };
}

export async function addComment(actor: Actor, itemId: string, raw: unknown) {
  const { item } = await interactable(actor, itemId);
  const { body } = commentSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const comment = await tx.mediaComment.create({ data: { itemId, authorId: actor.id, body } });
    if (item.uploaderId && item.uploaderId !== actor.id) await createNotification(tx, { userId: item.uploaderId, dedupeKey: `media-comment:${comment.id}`, title: "Paylaşımına yorum yapıldı", body: `${actor.name}: ${body.slice(0, 200)}`, link: `/gallery/${itemId}` });
    return comment;
  });
}

export async function hideComment(actor: Actor, commentId: string) {
  const comment = await db.mediaComment.findUnique({ where: { id: commentId }, select: { authorId: true, itemId: true, item: { select: { eventId: true } } } });
  if (!comment) throw new NotFoundError("Yorum bulunamadı.");
  const { isOrganizer } = await eventRoles(actor, comment.item.eventId);
  if (!isOrganizer && comment.authorId !== actor.id) throw new NotFoundError("Yorum bulunamadı.");
  await db.$transaction(async (tx) => {
    await tx.mediaComment.update({ where: { id: commentId }, data: { isHidden: true } });
    await writeAudit(tx, { actorId: actor.id, eventId: comment.item.eventId, action: "media.comment_hidden", entityType: "MediaComment", entityId: commentId });
  });
}

/** Etiketleme: yükleyen veya organizatör, yalnızca etkinlik üyelerini etiketler. Etiketlenen kişi etiketi kaldırabilir. */
export async function tagUser(actor: Actor, itemId: string, userId: string) {
  const { item, isOrganizer } = await interactable(actor, itemId);
  if (!isOrganizer && item.uploaderId !== actor.id) throw new NotFoundError("İçerik bulunamadı.");
  if (!(await db.eventMembership.findFirst({ where: { eventId: item.eventId, userId, user: { isActive: true } }, select: { id: true } }))) throw new ValidationError("Yalnızca etkinlik üyeleri etiketlenebilir.");
  await db.$transaction(async (tx) => {
    const created = await tx.mediaTag.upsert({ where: { itemId_userId: { itemId, userId } }, update: {}, create: { itemId, userId } });
    if (userId !== actor.id) await createNotification(tx, { userId, dedupeKey: `media-tag:${created.id}`, title: "Bir paylaşımda etiketlendin", body: `${actor.name} seni bir fotoğrafta etiketledi. İstemezsen etiketi kaldırabilirsin.`, link: `/gallery/${itemId}` });
  });
}
export async function removeTag(actor: Actor, itemId: string, userId: string) {
  const { item, isOrganizer } = await getViewableItem(actor, itemId);
  if (!isOrganizer && item.uploaderId !== actor.id && userId !== actor.id) throw new NotFoundError("Etiket bulunamadı.");
  await db.mediaTag.deleteMany({ where: { itemId, userId } });
}

/** Takım etiketi: yükleyen veya organizatör, etkinliğin yayınlanmış takımını etiketler; aktif üyelere bildirim gider. */
export async function tagTeam(actor: Actor, itemId: string, teamId: string) {
  const { item, isOrganizer } = await interactable(actor, itemId);
  if (!isOrganizer && item.uploaderId !== actor.id) throw new NotFoundError("İçerik bulunamadı.");
  const team = await db.team.findFirst({ where: { id: teamId, eventId: item.eventId, event: { teamsPublishedAt: { not: null } } }, select: { name: true, members: { where: { leftAt: null }, select: { userId: true } } } });
  if (!team) throw new ValidationError("Yalnızca bu etkinliğin yayınlanmış takımları etiketlenebilir.");
  await db.$transaction(async (tx) => {
    const tag = await tx.mediaTeamTag.upsert({ where: { itemId_teamId: { itemId, teamId } }, update: {}, create: { itemId, teamId } });
    for (const { userId } of team.members) if (userId !== actor.id) await createNotification(tx, { userId, dedupeKey: `media-team-tag:${tag.id}:${userId}`, title: "Takımın bir paylaşımda etiketlendi", body: `${actor.name}, ${team.name} takımını etiketledi. İstemezseniz takım üyeleri etiketi kaldırabilir.`, link: `/gallery/${itemId}` });
  });
}
export async function removeTeamTag(actor: Actor, itemId: string, teamId: string) {
  const { item, isOrganizer } = await getViewableItem(actor, itemId);
  const allowed = isOrganizer || item.uploaderId === actor.id || (await db.teamMember.findFirst({ where: { teamId, userId: actor.id, leftAt: null }, select: { id: true } }));
  if (!allowed) throw new NotFoundError("Etiket bulunamadı.");
  await db.mediaTeamTag.deleteMany({ where: { itemId, teamId } });
}

export async function reportContent(actor: Actor, itemId: string, raw: unknown) {
  await getViewableItem(actor, itemId);
  const { reason, commentId } = reportSchema.parse(raw);
  if (commentId && !(await db.mediaComment.findFirst({ where: { id: commentId, itemId }, select: { id: true } }))) throw new NotFoundError("Yorum bulunamadı.");
  try {
    await db.mediaReport.create({ data: { itemId, commentId, reporterId: actor.id, reason } });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") throw new ConflictError("Bu içeriği zaten bildirdiniz; organizatör inceliyor.");
    throw error;
  }
}

export async function resolveReport(actor: Actor, reportId: string, raw: unknown) {
  const report = await db.mediaReport.findUnique({ where: { id: reportId }, select: { itemId: true, commentId: true, status: true, item: { select: { eventId: true } } } });
  if (!report) throw new NotFoundError("Bildirim bulunamadı.");
  await requireOrganizer(actor, report.item.eventId);
  const { action, resolution } = resolveSchema.parse(raw);
  await db.$transaction(async (tx) => {
    const changed = await tx.mediaReport.updateMany({ where: { id: reportId, status: "OPEN" }, data: { status: action === "HIDE" ? "RESOLVED" : "DISMISSED", resolution, resolvedById: actor.id, resolvedAt: new Date() } });
    if (!changed.count) throw new ConflictError("Bildirim zaten sonuçlandırıldı.");
    if (action === "HIDE") {
      if (report.commentId) await tx.mediaComment.update({ where: { id: report.commentId }, data: { isHidden: true } });
      else await tx.mediaItem.update({ where: { id: report.itemId }, data: { status: "HIDDEN", moderatedAt: new Date() } });
      // Aynı içerikteki diğer açık bildirimler de kapanır.
      await tx.mediaReport.updateMany({ where: { itemId: report.itemId, commentId: report.commentId, status: "OPEN" }, data: { status: "RESOLVED", resolution, resolvedById: actor.id, resolvedAt: new Date() } });
    }
    await writeAudit(tx, { actorId: actor.id, eventId: report.item.eventId, action: "media.report_" + action.toLowerCase(), entityType: "MediaReport", entityId: reportId, metadata: { resolution } });
  });
}
