import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { creativeInputsOpen } from "@/modules/creative/service";
import { getTeamAccess } from "./access";
import { compositionIssues, type GeneratedTeam, type Candidate } from "./generate";

const PERSON = { select: { id: true, name: true, email: true } } as const;

/** Yönetim: kurallar, uygun adaylar, ön izleme, takımlar, atanmamışlar, yaratıcı girdi takibi. */
export async function getTeamAdminPage(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true, teamsPublishedAt: true, creativeInputDeadline: true, settings: { select: { teamCount: true, programmersPerTeam: true, designersPerTeam: true } } } });
  if (!event) throw new NotFoundError();
  const rules = { teamCount: event.settings?.teamCount ?? 0, programmersPerTeam: event.settings?.programmersPerTeam ?? 0, designersPerTeam: event.settings?.designersPerTeam ?? 0 };
  const [participants, teams, generations, fields] = await Promise.all([
    db.eventMembership.findMany({ where: { eventId, role: "PARTICIPANT" }, orderBy: { user: { name: "asc" } }, select: { category: true, user: { select: { id: true, name: true, email: true, isActive: true } } } }),
    db.team.findMany({ where: { eventId }, orderBy: { number: "asc" }, select: { id: true, number: true, name: true, members: { orderBy: { joinedAt: "asc" }, select: { id: true, category: true, joinedAt: true, leftAt: true, leftReason: true, user: PERSON } } } }),
    db.teamGeneration.findMany({ where: { eventId }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, status: true, seed: true, assignment: true, createdAt: true, finalizedAt: true, createdBy: { select: { name: true } } } }),
    db.creativeInputField.findMany({ where: { eventId }, orderBy: { sortOrder: "asc" }, select: { id: true, label: true, type: true, required: true, isActive: true, sortOrder: true, _count: { select: { inputs: true } } } }),
  ]);
  const names = new Map(participants.map((p) => [p.user.id, p.user.name]));
  const preview = generations.find((g) => g.status === "PREVIEW");
  const previewData = preview ? (preview.assignment as { teams: GeneratedTeam[]; unassigned: Candidate[] }) : null;
  const active = new Set(teams.flatMap((t) => t.members.filter((m) => !m.leftAt).map((m) => m.user.id)));
  const requiredActive = fields.filter((f) => f.isActive && f.required).map((f) => f.id);
  const filled = requiredActive.length
    ? await db.creativeInput.groupBy({ by: ["userId"], where: { fieldId: { in: requiredActive } }, _count: { _all: true } })
    : [];
  const filledBy = new Map(filled.map((f) => [f.userId, f._count._all]));
  return {
    event, rules,
    participants: participants.map((p) => ({ ...p.user, category: p.category, inTeam: active.has(p.user.id), creativeFilled: filledBy.get(p.user.id) ?? 0 })),
    requiredCreativeCount: requiredActive.length,
    preview: preview && previewData ? {
      id: preview.id, seed: preview.seed, createdAt: preview.createdAt,
      teams: previewData.teams.map((t) => ({ number: t.number, members: t.members.map((m) => ({ ...m, name: names.get(m.userId) ?? "—" })) })),
      unassigned: previewData.unassigned.map((m) => ({ ...m, name: names.get(m.userId) ?? "—" })),
    } : null,
    teams: teams.map((t) => {
      const current = t.members.filter((m) => !m.leftAt);
      return { ...t, current, past: t.members.filter((m) => m.leftAt), issues: compositionIssues(current, rules) };
    }),
    history: generations.map(({ assignment: _a, ...g }) => { void _a; return g; }),
    fields,
  };
}

async function teamView(teamId: string, includePastMembers: boolean) {
  return db.team.findUniqueOrThrow({
    where: { id: teamId },
    select: {
      id: true, number: true, name: true, logoUrl: true, bio: true, githubUrl: true, version: true, eventId: true,
      event: { select: { id: true, name: true, teamsPublishedAt: true, publishStatus: true } },
      members: {
        where: includePastMembers ? {} : { leftAt: null },
        orderBy: { joinedAt: "asc" },
        select: { id: true, category: true, leftAt: true, user: { select: { id: true, name: true, githubUrl: true, portfolioUrl: true, bio: true } } },
      },
    },
  });
}

/** Takım detayı: üyeler ve takım içi yaratıcı girdiler (yalnızca aktif üyelerin girdileri, yalnızca yetkililere). */
export async function getTeamDetail(actor: Actor, teamId: string) {
  const access = await getTeamAccess(actor, teamId);
  const team = await teamView(teamId, access.isOrganizer);
  const memberIds = team.members.filter((m) => !m.leftAt).map((m) => m.user.id);
  const inputs = await db.creativeInput.findMany({
    where: { userId: { in: memberIds }, field: { eventId: team.eventId, isActive: true } },
    orderBy: [{ field: { sortOrder: "asc" } }],
    select: { value: true, userId: true, field: { select: { label: true, type: true } } },
  });
  return { access, team, inputs };
}

/** Panel: kullanıcının yayınlanmış takımları. */
export async function getMyTeams(actor: Actor) {
  const memberships = await db.teamMember.findMany({ where: { userId: actor.id, leftAt: null, event: { teamsPublishedAt: { not: null } } }, select: { teamId: true } });
  return Promise.all(memberships.map((m) => getTeamDetail(actor, m.teamId)));
}

/** Panel: katılımcının yaratıcı girdi formları (yayındaki etkinlikler). Takımlar yayınlanmadan kimse başkasının girdisini göremez. */
export async function getMyCreativeForms(actor: Actor, now = new Date()) {
  const memberships = await db.eventMembership.findMany({ where: { userId: actor.id, role: "PARTICIPANT", event: { publishStatus: "PUBLISHED" } }, select: { event: { select: { id: true, name: true, creativeInputDeadline: true, teamsPublishedAt: true } } } });
  return Promise.all(
    memberships.map(async ({ event }) => {
      const fields = await db.creativeInputField.findMany({ where: { eventId: event.id, isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, label: true, type: true, required: true, inputs: { where: { userId: actor.id }, select: { value: true } } } });
      return { event, open: creativeInputsOpen(event, now), fields: fields.map(({ inputs, ...f }) => ({ ...f, value: inputs[0]?.value ?? "" })) };
    }),
  );
}
