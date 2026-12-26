import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import type { Role } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@/lib/errors";

/** Oturumdaki kullanıcının yetki kontrolleri için gereken dar görünümü. */
export type Actor = {
  id: string;
  name: string;
  email: string;
  globalRoles: Role[];
};

/** Kullanıcı kimliğinden Actor yükler; pasif veya bulunamayan kullanıcı için null. */
export async function loadActor(userId: string): Promise<Actor | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, isActive: true, roles: { select: { role: true } } },
  });
  if (!user || !user.isActive) return null;
  return { id: user.id, name: user.name, email: user.email, globalRoles: user.roles.map((r) => r.role) };
}

/** İstek başına bir kez oturumu okur (React cache). Oturum yoksa null. */
export const getCurrentActor = cache(async (): Promise<Actor | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return loadActor(session.user.id);
});

/** Bu isteği yapan oturumun kaydı (oturum listesi "bu cihaz" bilgisini buradan alır). */
export async function getCurrentSessionId(): Promise<string | null> {
  return (await auth.api.getSession({ headers: await headers() }))?.session.id ?? null;
}

export async function requireActor(): Promise<Actor> {
  const actor = await getCurrentActor();
  if (!actor) throw new UnauthorizedError();
  return actor;
}

export function isSystemAdmin(actor: Actor): boolean {
  return actor.globalRoles.includes("SYSTEM_ADMIN");
}

export function requireSystemAdmin(actor: Actor): void {
  if (!isSystemAdmin(actor)) throw new ForbiddenError();
}

/** Etkinlik bazlı rol kontrolü. Sistem yöneticisi her etkinlikte yetkilidir. */
export async function hasEventRole(actor: Actor, eventId: string, roles: readonly Role[]): Promise<boolean> {
  if (isSystemAdmin(actor)) return true;
  const membership = await db.eventMembership.findFirst({
    where: { eventId, userId: actor.id, role: { in: [...roles] } },
    select: { id: true },
  });
  return membership !== null;
}

/**
 * Etkinlik rolü zorunlu kılar. Yetkisiz kullanıcıya etkinliğin varlığını sızdırmamak için
 * varsayılan olarak NotFoundError fırlatır (IDOR/BOLA koruması).
 */
export async function requireEventRole(actor: Actor, eventId: string, roles: readonly Role[]): Promise<void> {
  if (!(await hasEventRole(actor, eventId, roles))) throw new NotFoundError("Etkinlik bulunamadı.");
}

/** Kaynak sahipliği: kayıt sahibi veya sistem yöneticisi. */
export function requireOwnerOrAdmin(actor: Actor, ownerId: string): void {
  if (actor.id !== ownerId && !isSystemAdmin(actor)) throw new NotFoundError();
}

/** Yönetim paneline erişim: sistem yöneticisi veya herhangi bir etkinlikte organizatör. */
export async function canAccessAdmin(actor: Actor): Promise<boolean> {
  if (isSystemAdmin(actor)) return true;
  const count = await db.eventMembership.count({ where: { userId: actor.id, role: "ORGANIZER" } });
  return count > 0;
}
