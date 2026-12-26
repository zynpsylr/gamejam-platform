import "server-only";
import { db } from "@/lib/db";
import { type Actor, hasEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { publicGameWhere } from "@/modules/games/access";
import { playUrl } from "@/modules/games/play-token";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { computeResults, juryWindow, voteWindow } from "./rules";

const PERSON = { select: { id: true, name: true } } as const;
const SCHEDULE = { id: true, name: true, slug: true, juryStartsAt: true, juryEndsAt: true, resultsAt: true, resultsScheduled: true, resultsPublishedAt: true, publicVoteStartsAt: true, publicVoteEndsAt: true, publishStatus: true } as const;

/** Organizatör jüri paneli: ölçütler, atama matrisi, ilerleme, hesaplanan sıralama, ödüller, halk oyu. Jüri adları ve puanları yalnızca burada. */
export async function getJuryAdmin(actor: Actor, eventId: string, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  const [event, criteria, jury, games, assignments, awards, votes] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: SCHEDULE }),
    db.evaluationCriterion.findMany({ where: { eventId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.eventMembership.findMany({ where: { eventId, role: "JURY", user: { isActive: true } }, orderBy: { user: { name: "asc" } }, select: { user: PERSON } }),
    db.game.findMany({ where: { eventId, submittedAt: { not: null } }, orderBy: { title: "asc" }, select: { id: true, title: true, publishStatus: true, team: { select: { name: true, members: { select: { userId: true } } } } } }),
    db.juryAssignment.findMany({ where: { eventId }, select: { id: true, juryId: true, gameId: true, isActive: true, evaluation: { select: { id: true, status: true, submittedAt: true, comment: true, scores: { select: { criterionId: true, score: true } } } } } }),
    db.award.findMany({ where: { eventId }, orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }], select: { id: true, name: true, description: true, sortOrder: true, gameId: true, isActive: true, game: { select: { title: true } } } }),
    db.publicVote.groupBy({ by: ["gameId"], where: { eventId }, _count: true }),
  ]);
  const active = assignments.filter((a) => a.isActive);
  const submitted = active.filter((a) => a.evaluation?.status === "SUBMITTED");
  const activeCriteria = criteria.filter((c) => c.isActive);
  const results = computeResults(games, activeCriteria, submitted.map((a) => ({ gameId: a.gameId, scores: a.evaluation!.scores })));
  const voteCount = new Map(votes.map((v) => [v.gameId, v._count]));
  return {
    event, criteria, jury: jury.map((j) => j.user), games, assignments, awards,
    results: results.map((r) => ({ ...r, votes: voteCount.get(r.game.id) ?? 0 })),
    progress: { active: active.length, submitted: submitted.length, drafts: active.filter((a) => a.evaluation?.status === "DRAFT").length },
    window: juryWindow(event, now), vote: voteWindow(event, now),
    criteriaLocked: assignments.some((a) => a.evaluation?.status === "SUBMITTED"),
  };
}

/** Jürinin kendi etkin atamaları (tüm etkinlikler). */
export async function getMyJuryAssignments(actor: Actor, now = new Date()) {
  const rows = await db.juryAssignment.findMany({
    where: { juryId: actor.id, isActive: true, event: { memberships: { some: { userId: actor.id, role: "JURY" } } } },
    orderBy: [{ event: { startsAt: "desc" } }, { game: { title: "asc" } }],
    select: { id: true, game: { select: { title: true, team: { select: { name: true } } } }, evaluation: { select: { status: true, submittedAt: true } }, event: { select: { id: true, name: true, juryStartsAt: true, juryEndsAt: true, resultsPublishedAt: true } } },
  });
  return rows.map((r) => ({ ...r, window: juryWindow(r.event, now) }));
}

/** Tek değerlendirme sayfası: yalnızca atamanın sahibi jüri. Oyun, değerlendirmenin bağlı olduğu (yoksa nihai) sürümle oynatılır. */
export async function getJuryEvaluation(actor: Actor, assignmentId: string, now = new Date()) {
  const a = await db.juryAssignment.findFirst({
    where: { id: assignmentId, juryId: actor.id, isActive: true },
    select: {
      id: true, eventId: true,
      event: { select: SCHEDULE },
      game: { select: { id: true, title: true, summary: true, description: true, controls: true, engine: true, githubUrl: true, videoUrl: true, coverKey: true, finalVersion: { select: { id: true, number: true, entryPath: true, externalUrl: true } }, screenshots: { where: { removedAt: null }, orderBy: { position: "asc" }, select: { id: true, storageKey: true, caption: true } }, team: { select: { name: true } } } },
      evaluation: { select: { id: true, status: true, comment: true, version: true, submittedAt: true, gameVersion: { select: { id: true, number: true, entryPath: true, externalUrl: true } }, scores: { select: { criterionId: true, score: true } } } },
    },
  });
  if (!a || !(await hasEventRole(actor, a.eventId, ["JURY"]))) throw new NotFoundError("Değerlendirme bulunamadı.");
  const criteria = await db.evaluationCriterion.findMany({ where: { eventId: a.eventId, isActive: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, description: true, maxScore: true, weight: true } });
  const version = a.evaluation?.gameVersion ?? a.game.finalVersion;
  const window = juryWindow(a.event, now);
  return {
    ...a, criteria, window,
    playUrl: version ? playUrl(version, 4 * 60 * 60) : null,
    externalUrl: version?.externalUrl ?? null,
    versionNumber: version?.number ?? null,
    canEdit: window.open && !a.event.resultsPublishedAt && a.evaluation?.status !== "SUBMITTED" && criteria.length > 0 && !!version,
  };
}

/** Genel sonuçlar: yalnızca yayınlandıysa. Ödül alan oyun yayınlanmamışsa bağlantısız ad gösterilir. Halkın favorisi oy sayısıyla. */
export async function getPublicResults(eventId: string) {
  const event = await db.event.findFirst({ where: { id: eventId, publishStatus: { in: ["PUBLISHED", "ARCHIVED"] }, resultsPublishedAt: { not: null } }, select: { id: true } });
  if (!event) return null;
  const [awards, votes] = await Promise.all([
    db.award.findMany({ where: { eventId, isActive: true, gameId: { not: null } }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, description: true, game: { select: { id: true, title: true, publishStatus: true, finalVersionId: true, team: { select: { name: true } } } } } }),
    db.publicVote.groupBy({ by: ["gameId"], where: { eventId, game: publicGameWhere }, _count: true, orderBy: { _count: { gameId: "desc" } }, take: 1 }),
  ]);
  const favorite = votes[0] ? await db.game.findUnique({ where: { id: votes[0].gameId }, select: { id: true, title: true, team: { select: { name: true } } } }) : null;
  return {
    awards: awards.map((a) => ({ ...a, game: a.game && { id: a.game.id, title: a.game.title, team: a.game.team, isPublic: a.game.publishStatus === "APPROVED" && !!a.game.finalVersionId } })),
    favorite: favorite && { ...favorite, votes: votes[0]._count },
  };
}

/** Oyun detayındaki ödüller (sonuçlar yayınlandıysa) ve oylama durumu. Kişisel oy bilgisi yalnızca giriş yapmış kullanıcıya. */
export async function getGameVoteState(actor: Actor | null, gameId: string, now = new Date()) {
  const game = await db.game.findFirst({ where: { id: gameId, ...publicGameWhere }, select: { id: true, eventId: true, teamId: true, event: { select: { publicVoteStartsAt: true, publicVoteEndsAt: true, resultsPublishedAt: true } }, awards: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } } } });
  if (!game) throw new NotFoundError("Oyun bulunamadı.");
  const window = voteWindow(game.event, now);
  const [myVote, ownTeam, votes] = await Promise.all([
    actor ? db.publicVote.findUnique({ where: { eventId_userId: { eventId: game.eventId, userId: actor.id } }, select: { gameId: true, game: { select: { title: true } } } }) : null,
    actor ? db.teamMember.findFirst({ where: { teamId: game.teamId, userId: actor.id }, select: { id: true } }) : null,
    game.event.resultsPublishedAt ? db.publicVote.count({ where: { gameId } }) : null,
  ]);
  return {
    window, loggedIn: !!actor, isOwnTeam: !!ownTeam,
    myVote: myVote ? { gameId: myVote.gameId, title: myVote.game.title, isThis: myVote.gameId === gameId } : null,
    awards: game.event.resultsPublishedAt ? game.awards : [],
    votes,
  };
}
