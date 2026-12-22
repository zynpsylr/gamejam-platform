import "server-only";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";

export type TeamAccess = { team: { id: string; eventId: string; version: number }; isOrganizer: boolean; isMember: boolean; isStaff: boolean; publishedAt: Date | null };

/**
 * Takım çalışma alanı: yalnızca aktif üyeler, etkinlik organizatörleri/yöneticiler ve etkinliğin eğitmenleri (yetkili görevli) görür.
 * Takımlar yayınlanmadan üyelere kapalıdır. Ayrılan üyenin erişimi ayrıldığı anda biter.
 */
export async function getTeamAccess(actor: Actor, teamId: string): Promise<TeamAccess> {
  const team = await db.team.findUnique({ where: { id: teamId }, select: { id: true, eventId: true, version: true, event: { select: { teamsPublishedAt: true, publishStatus: true } } } });
  if (!team) throw new NotFoundError("Takım bulunamadı.");
  const [roles, membership] = await Promise.all([
    db.eventMembership.findMany({ where: { eventId: team.eventId, userId: actor.id }, select: { role: true } }),
    db.teamMember.findFirst({ where: { teamId, userId: actor.id, leftAt: null }, select: { id: true } }),
  ]);
  const r = roles.map((x) => x.role);
  const isOrganizer = isSystemAdmin(actor) || r.includes("ORGANIZER");
  const isStaff = r.includes("INSTRUCTOR") || r.includes("ASSISTANT_INSTRUCTOR");
  const published = !!team.event.teamsPublishedAt;
  const isMember = !!membership && published;
  if (!isOrganizer && !(published && (isMember || isStaff))) throw new NotFoundError("Takım bulunamadı.");
  return { team: { id: team.id, eventId: team.eventId, version: team.version }, isOrganizer, isMember, isStaff, publishedAt: team.event.teamsPublishedAt };
}
