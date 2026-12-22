import "server-only";
import { db, type DbTx } from "@/lib/db";
import { type Actor, isSystemAdmin } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { createNotification } from "@/modules/notifications/service";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { allocationSchema, cateringSchema, equipmentSchema, orgTaskSchema, orgTaskStatusSchema, workspaceSchema } from "./schemas";

/** Kurum envanteri: sistem yöneticisi veya global organizatör rolü. */
export function canManageInventory(actor: Actor) {
  return isSystemAdmin(actor) || actor.globalRoles.includes("ORGANIZER");
}
function requireInventoryManager(actor: Actor) {
  if (!canManageInventory(actor)) throw new NotFoundError();
}

async function allocatedQuantity(tx: DbTx, equipmentId: string) {
  const r = await tx.equipmentAllocation.aggregate({ where: { equipmentId, returnedAt: null }, _sum: { quantity: true } });
  return r._sum.quantity ?? 0;
}

export async function saveEquipment(actor: Actor, equipmentId: string | null, raw: unknown) {
  requireInventoryManager(actor);
  const { version, ...input } = equipmentSchema.parse(raw);
  try {
    await db.$transaction(async (tx) => {
      if (!equipmentId) {
        const e = await tx.equipment.create({ data: input });
        await writeAudit(tx, { actorId: actor.id, action: "equipment.created", entityType: "Equipment", entityId: e.id, metadata: { quantity: input.quantity } });
        return;
      }
      await tx.$queryRaw`SELECT id FROM equipment WHERE id = ${equipmentId}::uuid FOR UPDATE`;
      const inUse = await allocatedQuantity(tx, equipmentId);
      if (input.quantity < inUse) throw new ConflictError(`Şu an ${inUse} adet tahsisli; toplam adet bundan az olamaz.`);
      if (!input.isActive && inUse) throw new ConflictError("Tahsisli ekipman pasifleştirilemez; önce iade alın.");
      const changed = await tx.equipment.updateMany({ where: { id: equipmentId, version }, data: { ...input, version: { increment: 1 } } });
      if (!changed.count) throw new ConflictError("Ekipman başka biri tarafından değiştirildi. Sayfayı yenileyin.");
      await writeAudit(tx, { actorId: actor.id, action: "equipment.updated", entityType: "Equipment", entityId: equipmentId, metadata: { quantity: input.quantity, isActive: input.isActive } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Bu seri numarasıyla kayıtlı ekipman var.");
    throw error;
  }
}

/** Ekipman tahsisi: ekipman satırı kilitlenir; eş zamanlı tahsislerde stok aşılamaz. */
export async function allocateEquipment(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = allocationSchema.parse(raw);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    await tx.$queryRaw`SELECT id FROM equipment WHERE id = ${input.equipmentId}::uuid FOR UPDATE`;
    const equipment = await tx.equipment.findFirst({ where: { id: input.equipmentId, isActive: true }, select: { name: true, quantity: true } });
    if (!equipment) throw new ValidationError("Ekipman bulunamadı.", { equipmentId: ["Ekipman bulunamadı."] });
    const available = equipment.quantity - (await allocatedQuantity(tx, input.equipmentId));
    if (input.quantity > available) throw new ConflictError(`${equipment.name} için yalnızca ${available} adet müsait.`);
    if (input.teamId && !(await tx.team.count({ where: { id: input.teamId, eventId } }))) throw new ValidationError("Takım bulunamadı.", { teamId: ["Takım bulunamadı."] });
    if (input.holderId && !(await tx.eventMembership.count({ where: { eventId, userId: input.holderId } }))) throw new ValidationError("Kişi bu etkinlikte değil.", { holderId: ["Kişi bu etkinlikte değil."] });
    const a = await tx.equipmentAllocation.create({ data: { ...input, eventId, allocatedById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "equipment.allocated", entityType: "EquipmentAllocation", entityId: a.id, metadata: { equipment: equipment.name, quantity: input.quantity } });
    return a;
  });
}

/** İade arşivlenmiş etkinlikte de alınabilir (ekipman kuruma döner). */
export async function returnEquipment(actor: Actor, allocationId: string) {
  const a = await db.equipmentAllocation.findUnique({ where: { id: allocationId }, select: { eventId: true, equipmentId: true } });
  if (!a) throw new NotFoundError("Tahsis bulunamadı.");
  await requireEventOrganizer(actor, a.eventId);
  await db.$transaction(async (tx) => {
    const changed = await tx.equipmentAllocation.updateMany({ where: { id: allocationId, returnedAt: null }, data: { returnedAt: new Date(), returnedById: actor.id } });
    if (!changed.count) throw new ConflictError("Ekipman zaten iade alınmış.");
    await writeAudit(tx, { actorId: actor.id, eventId: a.eventId, action: "equipment.returned", entityType: "EquipmentAllocation", entityId: allocationId });
  });
}

/** Takım çalışma alanı. Boş konum kaydı kaldırmaz; "Belirlenmedi" olarak kalır. Takım üyelerine bildirim gider. */
export async function setWorkspace(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = workspaceSchema.parse(raw);
  if (input.location.length < 2) throw new ValidationError("Çalışma alanını yazın.", { location: ["Çalışma alanını yazın."] });
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    const team = await tx.team.findFirst({ where: { id: input.teamId, eventId }, select: { id: true, name: true, members: { where: { leftAt: null }, select: { userId: true } } } });
    if (!team) throw new ValidationError("Takım bulunamadı.", { teamId: ["Takım bulunamadı."] });
    const w = await tx.workspaceAllocation.upsert({ where: { teamId: team.id }, create: { eventId, teamId: team.id, location: input.location, notes: input.notes, updatedById: actor.id }, update: { location: input.location, notes: input.notes, updatedById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "workspace.assigned", entityType: "WorkspaceAllocation", entityId: w.id, metadata: { team: team.name, location: input.location } });
    for (const m of team.members) {
      await createNotification(tx, { userId: m.userId, title: "Çalışma alanınız belirlendi", body: `${team.name}: ${input.location}`, link: `/team/${team.id}`, dedupeKey: `workspace:${w.id}:${m.userId}:${Date.now()}` });
    }
  });
}

export async function saveCateringPlan(actor: Actor, eventId: string, planId: string | null, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = cateringSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (!planId) {
      const p = await tx.cateringPlan.create({ data: { eventId, ...input } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "catering.created", entityType: "CateringPlan", entityId: p.id });
      return;
    }
    const changed = await tx.cateringPlan.updateMany({ where: { id: planId, eventId, version }, data: { ...input, version: { increment: 1 } } });
    if (!changed.count) {
      if (!(await tx.cateringPlan.count({ where: { id: planId, eventId } }))) throw new NotFoundError("Plan bulunamadı.");
      throw new ConflictError("Plan başka biri tarafından değiştirildi. Sayfayı yenileyin.");
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: "catering.updated", entityType: "CateringPlan", entityId: planId, metadata: { status: input.status } });
  });
}

async function requireOrganizerAssignee(tx: DbTx, eventId: string, assigneeId: string | null) {
  if (assigneeId && !(await tx.eventMembership.count({ where: { eventId, userId: assigneeId, role: "ORGANIZER" } })))
    throw new ValidationError("Görev yalnızca bu etkinliğin organizatörlerine atanabilir.", { assigneeId: ["Görev yalnızca bu etkinliğin organizatörlerine atanabilir."] });
}

export async function saveOrgTask(actor: Actor, eventId: string, taskId: string | null, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = orgTaskSchema.parse(raw);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    await requireOrganizerAssignee(tx, eventId, input.assigneeId);
    let previousAssignee: string | null = null;
    let id = taskId;
    if (!taskId) {
      id = (await tx.organizationTask.create({ data: { eventId, ...input, createdById: actor.id } })).id;
    } else {
      const current = await tx.organizationTask.findFirst({ where: { id: taskId, eventId }, select: { assigneeId: true } });
      if (!current) throw new NotFoundError("Görev bulunamadı.");
      previousAssignee = current.assigneeId;
      const changed = await tx.organizationTask.updateMany({ where: { id: taskId, eventId, version }, data: { ...input, version: { increment: 1 } } });
      if (!changed.count) throw new ConflictError("Görev başka biri tarafından değiştirildi. Sayfayı yenileyin.");
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: taskId ? "org_task.updated" : "org_task.created", entityType: "OrganizationTask", entityId: id!, metadata: { assigneeId: input.assigneeId } });
    if (input.assigneeId && input.assigneeId !== previousAssignee && input.assigneeId !== actor.id) {
      await createNotification(tx, { userId: input.assigneeId, title: "Size bir organizasyon görevi atandı", body: input.title, link: `/admin/events/${eventId}/tasks`, dedupeKey: `org-task:${id}:${input.assigneeId}:${Date.now()}` });
    }
  });
}

export async function setOrgTaskStatus(actor: Actor, taskId: string, raw: unknown) {
  const { status, version } = orgTaskStatusSchema.parse(raw);
  const task = await db.organizationTask.findUnique({ where: { id: taskId }, select: { eventId: true } });
  if (!task) throw new NotFoundError("Görev bulunamadı.");
  await requireEventOrganizer(actor, task.eventId);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, task.eventId);
    const changed = await tx.organizationTask.updateMany({ where: { id: taskId, version }, data: { status, completedAt: status === "DONE" ? new Date() : null, version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Görev başka biri tarafından değiştirildi. Sayfayı yenileyin.");
    await writeAudit(tx, { actorId: actor.id, eventId: task.eventId, action: "org_task.status", entityType: "OrganizationTask", entityId: taskId, metadata: { status } });
  });
}
