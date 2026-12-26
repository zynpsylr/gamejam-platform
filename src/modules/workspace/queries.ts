import "server-only";
import { getTeamResources } from "@/modules/resources/queries";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { getTeamDetail } from "@/modules/teams/queries";
import { isThemeRevealed, themeRevealTime } from "@/modules/competition/rules";

const PERSON = { select: { id: true, name: true } } as const;
const REPLIES = { orderBy: { createdAt: "asc" as const }, select: { id: true, body: true, createdAt: true, author: PERSON } };

/** Takım çalışma alanının tamamı: üyeler/girdiler + yarışma bilgisi + görevler + Devlog + destek talepleri (rol bazlı süzülür). */
export async function getTeamWorkspace(actor: Actor, teamId: string, now = new Date()) {
  const detail = await getTeamDetail(actor, teamId);
  const { access, team } = detail;
  const supportWhere = access.isMember || access.isOrganizer ? { teamId } : { teamId, OR: [{ instructorId: actor.id }, { instructorId: null }] };
  const [event, competition, tasks, devlogs, support, instructors, resources] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: team.eventId }, select: { competitionStartsAt: true, competitionEndsAt: true, submissionDeadline: true, publishStatus: true } }),
    db.competition.findUnique({ where: { eventId: team.eventId }, select: { theme: true, themeDescription: true, themeRevealAt: true, rules: true } }),
    db.teamTask.findMany({ where: { teamId }, orderBy: [{ status: "asc" }, { dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], select: { id: true, title: true, description: true, status: true, dueAt: true, version: true, assignee: PERSON } }),
    db.devlog.findMany({ where: { teamId, ...(access.isOrganizer ? {} : { isHidden: false }) }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, body: true, imageUrl: true, isHidden: true, createdAt: true, author: PERSON } }),
    db.supportRequest.findMany({ where: supportWhere, orderBy: { createdAt: "desc" }, select: { id: true, title: true, description: true, status: true, createdAt: true, instructor: PERSON, createdBy: PERSON, replies: REPLIES } }),
    db.eventMembership.findMany({ where: { eventId: team.eventId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] }, user: { isActive: true } }, distinct: ["userId"], select: { user: PERSON } }),
    getTeamResources(teamId),
  ]);
  const revealed = isThemeRevealed(competition, event, now);
  return {
    ...detail,
    event,
    competition: {
      // Tema açıklanmadan yalnızca organizatöre gönderilir (sayfa kaynağında da bulunmaz).
      theme: revealed || access.isOrganizer ? competition?.theme ?? null : null,
      themeDescription: revealed || access.isOrganizer ? competition?.themeDescription ?? null : null,
      revealAt: themeRevealTime(competition, event),
      revealed,
      rules: competition?.rules ?? null,
    },
    tasks, devlogs, support, resources,
    instructors: instructors.map((i) => i.user),
    canWrite: (access.isMember || access.isOrganizer) && event.publishStatus !== "ARCHIVED",
  };
}

/** Eğitmen: kendisine atanmış veya atanmamış (etkinliğindeki) destek talepleri. */
export async function getMySupportQueue(actor: Actor) {
  const events = await db.eventMembership.findMany({ where: { userId: actor.id, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] }, event: { teamsPublishedAt: { not: null } } }, select: { eventId: true } });
  if (!events.length) return [];
  return db.supportRequest.findMany({
    where: { team: { eventId: { in: events.map((e) => e.eventId) } }, OR: [{ instructorId: actor.id }, { instructorId: null }] },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, description: true, status: true, createdAt: true, instructor: PERSON, team: { select: { id: true, name: true, event: { select: { name: true } } } }, replies: REPLIES },
  });
}
