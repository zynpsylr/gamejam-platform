import "server-only";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";

export async function eventRoles(actor: Actor | null, eventId: string) {
  if (!actor) return { isMember: false, isOrganizer: false };
  const roles = await db.eventMembership.findMany({ where: { eventId, userId: actor.id }, select: { role: true } });
  const isOrganizer = isSystemAdmin(actor) || roles.some((r) => r.role === "ORGANIZER");
  return { isMember: isOrganizer || roles.length > 0, isOrganizer };
}

/**
 * Medya görünürlüğü: organizatör her şeyi; yükleyen kendi içeriğini; onaylı herkese açık içerik (etkinlik yayında/arşivde) herkese;
 * onaylı üyelere özel içerik yalnızca etkinlik üyelerine. Diğer durumlarda "bulunamadı".
 */
export async function getViewableItem(actor: Actor | null, itemId: string) {
  const item = await db.mediaItem.findUnique({ where: { id: itemId }, include: { event: { select: { id: true, name: true, slug: true, publishStatus: true } }, album: { select: { id: true, title: true, visibility: true } } } });
  if (!item) throw new NotFoundError("İçerik bulunamadı.");
  const roles = await eventRoles(actor, item.eventId);
  const own = !!actor && item.uploaderId === actor.id;
  const effective = item.album?.visibility === "MEMBERS" ? "MEMBERS" : item.visibility;
  const approvedVisible = item.status === "APPROVED" && (effective === "PUBLIC" ? item.event.publishStatus !== "DRAFT" || roles.isMember : roles.isMember);
  if (!roles.isOrganizer && !own && !approvedVisible) throw new NotFoundError("İçerik bulunamadı.");
  return { item, ...roles, own, isPublic: item.status === "APPROVED" && effective === "PUBLIC" && item.event.publishStatus !== "DRAFT" };
}
