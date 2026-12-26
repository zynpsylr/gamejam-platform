import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { Prisma } from "@/generated/prisma/client";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { canManageInventory } from "./service";

async function availability(equipmentIds?: string[]) {
  const rows = await db.equipmentAllocation.groupBy({ by: ["equipmentId"], where: { returnedAt: null, ...(equipmentIds ? { equipmentId: { in: equipmentIds } } : {}) }, _sum: { quantity: true } });
  return new Map(rows.map((r) => [r.equipmentId, r._sum.quantity ?? 0]));
}

export async function getInventory(actor: Actor) {
  if (!canManageInventory(actor)) throw new NotFoundError();
  const [items, used, active] = await Promise.all([
    db.equipment.findMany({ orderBy: [{ isActive: "desc" }, { category: "asc" }, { name: "asc" }] }),
    availability(),
    db.equipmentAllocation.findMany({ where: { returnedAt: null }, orderBy: { allocatedAt: "desc" }, select: { id: true, quantity: true, dueAt: true, equipmentId: true, event: { select: { name: true } }, team: { select: { name: true } }, holder: { select: { name: true } } } }),
  ]);
  return { items: items.map((i) => ({ ...i, allocated: used.get(i.id) ?? 0 })), active };
}

/** Kaynak, çalışma alanı ve ikram planı ekranı. */
export async function getResourcesAdmin(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const [event, equipment, used, allocations, teams, members, catering, headcount] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true } }),
    db.equipment.findMany({ where: { isActive: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, category: true, quantity: true } }),
    availability(),
    db.equipmentAllocation.findMany({ where: { eventId }, orderBy: [{ returnedAt: { sort: "desc", nulls: "first" } }, { allocatedAt: "desc" }], include: { equipment: { select: { name: true } }, team: { select: { name: true } }, holder: { select: { name: true } } } }),
    db.team.findMany({ where: { eventId }, orderBy: { number: "asc" }, select: { id: true, number: true, name: true, workspace: { select: { location: true, notes: true } }, _count: { select: { members: { where: { leftAt: null } } } } } }),
    db.eventMembership.findMany({ where: { eventId }, distinct: ["userId"], orderBy: { user: { name: "asc" } }, select: { user: { select: { id: true, name: true } } } }),
    db.cateringPlan.findMany({ where: { eventId }, orderBy: { servesAt: "asc" } }),
    db.eventMembership.findMany({ where: { eventId, role: { not: "APPLICANT" } }, distinct: ["userId"], select: { userId: true } }),
  ]);
  const plannedCost = catering.filter((c) => c.status !== "CANCELLED" && c.estimatedCost).reduce((a, c) => a.plus(c.estimatedCost!), new Prisma.Decimal(0));
  return {
    event, teams, allocations, catering, plannedCost: plannedCost.toFixed(2), suggestedHeadcount: headcount.length,
    equipment: equipment.map((e) => ({ ...e, available: e.quantity - (used.get(e.id) ?? 0) })),
    people: members.map((m) => m.user),
  };
}

export async function getOrgTasks(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const [event, tasks, organizers] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true } }),
    db.organizationTask.findMany({ where: { eventId }, orderBy: [{ status: "asc" }, { dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], include: { assignee: { select: { id: true, name: true } } } }),
    db.eventMembership.findMany({ where: { eventId, role: "ORGANIZER" }, orderBy: { user: { name: "asc" } }, select: { user: { select: { id: true, name: true } } } }),
  ]);
  return { event, tasks, organizers: organizers.map((o) => o.user) };
}

/** Takım sayfası için: çalışma alanı ve takıma tahsisli (iade edilmemiş) ekipman. Erişim kontrolünü çağıran takım sorgusu yapar. */
export async function getTeamResources(teamId: string) {
  const [workspace, equipment] = await Promise.all([
    db.workspaceAllocation.findUnique({ where: { teamId }, select: { location: true, notes: true } }),
    db.equipmentAllocation.findMany({ where: { teamId, returnedAt: null }, select: { id: true, quantity: true, dueAt: true, equipment: { select: { name: true } } } }),
  ]);
  return { workspace, equipment };
}
