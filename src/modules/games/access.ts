import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { getTeamAccess } from "@/modules/teams/access";

/** Oyuna erişim: takım erişimi olan herkes (üye, organizatör, eğitmen). Yazma yetkisi serviste ayrıca denetlenir. */
export async function getGameAccess(actor: Actor, gameId: string) {
  const game = await db.game.findUnique({ where: { id: gameId }, select: { id: true, teamId: true, eventId: true } });
  if (!game) throw new NotFoundError("Oyun bulunamadı.");
  return { game, access: await getTeamAccess(actor, game.teamId) };
}

/** Yayın onayı ve nihai sürüm müdahalesi yalnızca etkinlik organizatörü veya sistem yöneticisi. */
export async function requireGameOrganizer(actor: Actor, gameId: string) {
  const game = await db.game.findUnique({ where: { id: gameId }, select: { id: true, teamId: true, eventId: true } });
  if (!game) throw new NotFoundError("Oyun bulunamadı.");
  if (!isSystemAdmin(actor)) {
    const role = await db.eventMembership.findFirst({ where: { eventId: game.eventId, userId: actor.id, role: "ORGANIZER" }, select: { id: true } });
    if (!role) throw new NotFoundError("Oyun bulunamadı.");
  }
  return game;
}

/** Genel görünürlük: yayın onaylı, nihai sürümü olan ve etkinliği taslak olmayan oyun. */
export const PUBLIC_GAME_EVENT = { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } } satisfies Prisma.EventWhereInput;
export const publicGameWhere = { publishStatus: "APPROVED", finalVersionId: { not: null }, event: PUBLIC_GAME_EVENT } satisfies Prisma.GameWhereInput;
