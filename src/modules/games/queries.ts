import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { readImage } from "@/lib/storage";
import { getTeamAccess } from "@/modules/teams/access";
import { requireEventOrganizer } from "@/modules/trainings/access";
import type { Prisma } from "@/generated/prisma/client";
import { PUBLIC_GAME_EVENT, publicGameWhere } from "./access";
import { hasSeparateGamesOrigin, playUrl } from "./play-token";
import { submissionWindow } from "./rules";

const PERSON = { select: { id: true, name: true } } as const;
const VERSION = { id: true, number: true, notes: true, entryPath: true, externalUrl: true, fileCount: true, totalBytes: true, archiveBytes: true, checksum: true, createdAt: true, createdBy: PERSON } as const;
const PREVIEW_TTL = 2 * 60 * 60;
const PUBLIC_TTL = 6 * 60 * 60;

/** Takımın teslim sayfası: üye/organizatör/eğitmen görür, yalnızca aktif üye ve açık pencerede yazılabilir. */
export async function getTeamGame(actor: Actor, teamId: string, now = new Date()) {
  const access = await getTeamAccess(actor, teamId);
  const [team, event, game] = await Promise.all([
    db.team.findUniqueOrThrow({ where: { id: teamId }, select: { id: true, name: true, number: true, githubUrl: true, members: { where: { leftAt: null }, orderBy: { joinedAt: "asc" }, select: { gameRole: true, category: true, user: PERSON } } } }),
    db.event.findUniqueOrThrow({ where: { id: access.team.eventId }, select: { id: true, name: true, competitionStartsAt: true, competitionEndsAt: true, submissionDeadline: true, juryStartsAt: true, publishStatus: true } }),
    db.game.findUnique({
      where: { teamId },
      include: { versions: { orderBy: { number: "desc" }, select: VERSION }, screenshots: { where: { removedAt: null }, orderBy: { position: "asc" } }, submittedBy: PERSON },
    }),
  ]);
  const window = submissionWindow(event, now);
  return {
    access, team, event, window,
    game: game && { ...game, versions: game.versions.map((v) => ({ ...v, playUrl: playUrl(v, PREVIEW_TTL) })) },
    canWrite: access.isMember && window.open && event.publishStatus !== "ARCHIVED",
    sandbox: sandboxFor(),
  };
}

/** Organizatör: etkinlikteki tüm takımlar ve oyun teslim durumları. */
export async function getEventGamesAdmin(actor: Actor, eventId: string, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  const [event, teams] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, competitionStartsAt: true, competitionEndsAt: true, submissionDeadline: true, juryStartsAt: true, teamsPublishedAt: true } }),
    db.team.findMany({
      where: { eventId },
      orderBy: { number: "asc" },
      select: {
        id: true, name: true, number: true,
        game: { include: { versions: { orderBy: { number: "desc" }, select: VERSION }, submittedBy: PERSON, reviewedBy: PERSON, _count: { select: { screenshots: { where: { removedAt: null } } } } } },
      },
    }),
  ]);
  const games = teams.map((t) => t.game).filter((g) => !!g);
  return {
    event, window: submissionWindow(event, now), sandbox: sandboxFor(),
    teams: teams.map((t) => ({ ...t, game: t.game && { ...t.game, versions: t.game.versions.map((v) => ({ ...v, playUrl: playUrl(v, PREVIEW_TTL) })) } })),
    stats: { teams: teams.length, drafts: games.filter((g) => !g.submittedAt).length, submitted: games.filter((g) => g.submittedAt).length, missing: teams.length - games.length, published: games.filter((g) => g.publishStatus === "APPROVED").length },
  };
}

export type GameFilters = { event?: string; engine?: string; genre?: string; q?: string; page?: number };

const GAME_CARD = { id: true, title: true, summary: true, genre: true, engine: true, coverKey: true, technologies: true, team: { select: { name: true } }, event: { select: { name: true, slug: true } } } as const;
export const GAMES_PAGE_SIZE = 24;

/** Genel oyun galerisi: yalnızca yayın onaylı oyunlar; sunucu tarafı filtre ve sayfalama. */
export async function getPublicGames(filters: GameFilters) {
  const where: Prisma.GameWhereInput = {
    ...publicGameWhere,
    ...(filters.event ? { event: { ...PUBLIC_GAME_EVENT, slug: filters.event } } : {}),
    ...(filters.engine ? { engine: { equals: filters.engine, mode: "insensitive" as const } } : {}),
    ...(filters.genre ? { genre: { equals: filters.genre, mode: "insensitive" as const } } : {}),
    ...(filters.q ? { OR: [{ title: { contains: filters.q, mode: "insensitive" as const } }, { summary: { contains: filters.q, mode: "insensitive" as const } }, { team: { name: { contains: filters.q, mode: "insensitive" as const } } }] } : {}),
  };
  const total = await db.game.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / GAMES_PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page ?? 1), pageCount);
  const [games, events, engines, genres] = await Promise.all([
    db.game.findMany({ where, orderBy: [{ publishedAt: "desc" }, { id: "asc" }], skip: (page - 1) * GAMES_PAGE_SIZE, take: GAMES_PAGE_SIZE, select: GAME_CARD }),
    db.event.findMany({ where: { games: { some: publicGameWhere } }, orderBy: { startsAt: "desc" }, select: { slug: true, name: true } }),
    db.game.findMany({ where: { ...publicGameWhere, engine: { not: null } }, distinct: ["engine"], select: { engine: true } }),
    db.game.findMany({ where: { ...publicGameWhere, genre: { not: null } }, distinct: ["genre"], select: { genre: true } }),
  ]);
  return { games, events, total, page, pageCount, engines: engines.map((e) => e.engine!).sort((a, b) => a.localeCompare(b, "tr")), genres: genres.map((g) => g.genre!).sort((a, b) => a.localeCompare(b, "tr")) };
}

export async function getLatestPastGames(take: number, now: Date) {
  // "Geçmiş" tanımı modules/events/public.ts → isPastEvent ile aynıdır.
  return db.game.findMany({ where: { AND: [publicGameWhere, { event: { OR: [{ publishStatus: "ARCHIVED" }, { phase: "COMPLETED" }, { endsAt: { lte: now } }] } }] }, orderBy: { publishedAt: "desc" }, take, select: GAME_CARD });
}

export async function getPublicEventGames(eventId: string) {
  return db.game.findMany({ where: { ...publicGameWhere, eventId }, orderBy: { title: "asc" }, select: GAME_CARD });
}

export async function getPublicGame(gameId: string) {
  const game = await db.game.findFirst({
    where: { id: gameId, ...publicGameWhere },
    include: {
      finalVersion: { select: { id: true, entryPath: true, externalUrl: true, number: true } },
      screenshots: { where: { removedAt: null }, orderBy: { position: "asc" } },
      team: { select: { name: true, logoUrl: true, members: { where: { leftAt: null }, orderBy: { joinedAt: "asc" }, select: { gameRole: true, user: { select: { name: true } } } } } },
      event: { select: { name: true, slug: true } },
    },
  });
  if (!game) throw new NotFoundError("Oyun bulunamadı.");
  return { ...game, playUrl: game.finalVersion ? playUrl(game.finalVersion, PUBLIC_TTL) : null, externalUrl: game.finalVersion?.externalUrl ?? null, sandbox: sandboxFor() };
}

/**
 * Oyun çerçevesi izinleri. Ayrı oyun origin'i varsa allow-same-origin verilir (oyun kendi origin'inde IndexedDB/fetch kullanabilir,
 * ana uygulamanın çerezlerine ve DOM'una yine erişemez). Ayrı origin yoksa çerçeve opak origin'de çalışır.
 * allow-top-navigation, allow-popups, allow-forms, allow-modals hiçbir durumda verilmez.
 */
function sandboxFor() {
  return hasSeparateGamesOrigin() ? "allow-scripts allow-same-origin allow-pointer-lock" : "allow-scripts allow-pointer-lock";
}

/** Oyun görseli: yayın onaylı oyunlarınki herkese, diğerleri takım erişimi olanlara. Görsel yoksa veya yetki yoksa bulunamadı. */
export async function getGameImage(actor: Actor | null, gameId: string, key: string) {
  const game = await db.game.findFirst({
    where: { id: gameId, OR: [{ coverKey: key }, { screenshots: { some: { storageKey: key, removedAt: null } } }] },
    select: { id: true, teamId: true, publishStatus: true, finalVersionId: true, event: { select: { publishStatus: true } } },
  });
  if (!game) throw new NotFoundError("Görsel bulunamadı.");
  const isPublic = game.publishStatus === "APPROVED" && !!game.finalVersionId && game.event.publishStatus !== "DRAFT";
  if (!isPublic) {
    if (!actor) throw new NotFoundError("Görsel bulunamadı.");
    await getTeamAccess(actor, game.teamId);
  }
  return { bytes: await readImage(key), isPublic };
}
