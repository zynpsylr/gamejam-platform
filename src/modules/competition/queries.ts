import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { isThemeRevealed, themeRevealTime } from "./rules";

/** Yönetim: yarışma ayarları, değişiklik geçmişi ve takımların ilerleme özeti. */
export async function getCompetitionAdmin(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true, competitionStartsAt: true, competitionEndsAt: true, submissionDeadline: true, juryStartsAt: true } });
  if (!event) throw new NotFoundError();
  const [competition, history, teams] = await Promise.all([
    db.competition.findUnique({ where: { eventId } }),
    db.auditLog.findMany({ where: { eventId, action: { startsWith: "competition." } }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, action: true, metadata: true, createdAt: true, actor: { select: { name: true } } } }),
    db.team.findMany({
      where: { eventId }, orderBy: { number: "asc" },
      select: { id: true, name: true, githubUrl: true, tasks: { select: { status: true } }, _count: { select: { devlogs: true } }, supportRequests: { select: { status: true } }, members: { where: { leftAt: null }, select: { id: true } } },
    }),
  ]);
  return {
    event, competition, history,
    revealAt: themeRevealTime(competition, event),
    teams: teams.map((t) => ({
      id: t.id, name: t.name, githubUrl: t.githubUrl, members: t.members.length, devlogs: t._count.devlogs,
      tasks: { total: t.tasks.length, done: t.tasks.filter((x) => x.status === "DONE").length },
      openSupport: t.supportRequests.filter((s) => s.status === "OPEN").length,
    })),
  };
}

/** Genel site: tema yalnızca açıklandıysa döner; aksi halde yalnızca açıklanma zamanı (tema metni sorgudan bile çıkmaz). */
export async function getPublicCompetition(eventId: string, now = new Date()) {
  const [event, competition] = await Promise.all([
    db.event.findUnique({ where: { id: eventId }, select: { competitionStartsAt: true, competitionEndsAt: true, submissionDeadline: true } }),
    db.competition.findUnique({ where: { eventId }, select: { theme: true, themeRevealAt: true, rules: true } }),
  ]);
  if (!event) return null;
  const revealed = isThemeRevealed(competition, event, now);
  const description = revealed ? (await db.competition.findUnique({ where: { eventId }, select: { themeDescription: true } }))?.themeDescription ?? null : null;
  return { ...event, revealAt: themeRevealTime(competition, event), theme: revealed ? competition!.theme : null, themeDescription: description, rules: competition?.rules ?? null };
}
