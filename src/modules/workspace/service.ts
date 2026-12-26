import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { enqueueEmail } from "@/modules/notifications/service";
import { getTeamAccess, type TeamAccess } from "@/modules/teams/access";
import { devlogSchema, supportReplySchema, supportSchema, taskSchema } from "./schemas";

/** Görev, Devlog ve destek talebi yazmak: aktif takım üyesi veya organizatör. Arşivlenmiş etkinlikte kapalı. */
async function requireWriter(actor: Actor, teamId: string) {
  const access = await getTeamAccess(actor, teamId);
  if (!access.isMember && !access.isOrganizer) throw new NotFoundError("Takım bulunamadı.");
  const event = await db.event.findUniqueOrThrow({ where: { id: access.team.eventId }, select: { publishStatus: true, name: true } });
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
  return { access, eventName: event.name };
}

async function assertActiveMember(teamId: string, userId: string | null) {
  if (!userId) return;
  const member = await db.teamMember.findFirst({ where: { teamId, userId, leftAt: null }, select: { id: true } });
  if (!member) throw new ValidationError("Sorumlu kişi takımın aktif üyesi olmalı.", { assigneeId: ["Takım üyesi seçin."] });
}

export async function saveTask(actor: Actor, teamId: string, taskId: string | null, raw: unknown) {
  const { access } = await requireWriter(actor, teamId);
  const { version, ...input } = taskSchema.parse(raw);
  await assertActiveMember(teamId, input.assigneeId);
  return db.$transaction(async (tx) => {
    if (!taskId) {
      const task = await tx.teamTask.create({ data: { teamId, ...input, createdById: actor.id } });
      await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "task.created", entityType: "TeamTask", entityId: task.id });
      return task;
    }
    const changed = await tx.teamTask.updateMany({ where: { id: taskId, teamId, version }, data: { ...input, version: { increment: 1 } } });
    if (!changed.count) {
      if (!(await tx.teamTask.findFirst({ where: { id: taskId, teamId }, select: { id: true } }))) throw new NotFoundError("Görev bulunamadı.");
      throw new ConflictError("Görev başka bir üye tarafından değiştirildi. Sayfayı yenileyin.");
    }
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "task.updated", entityType: "TeamTask", entityId: taskId, metadata: { status: input.status } });
    return null;
  });
}

export async function addDevlog(actor: Actor, teamId: string, raw: unknown) {
  const { access } = await requireWriter(actor, teamId);
  const input = devlogSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const devlog = await tx.devlog.create({ data: { teamId, authorId: actor.id, ...input } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "devlog.created", entityType: "Devlog", entityId: devlog.id });
    return devlog;
  });
}

/** Uygunsuz Devlog kaydını organizatör gizler (silinmez). */
export async function hideDevlog(actor: Actor, devlogId: string) {
  const devlog = await db.devlog.findUnique({ where: { id: devlogId }, select: { teamId: true } });
  if (!devlog) throw new NotFoundError();
  const access = await getTeamAccess(actor, devlog.teamId);
  if (!access.isOrganizer) throw new NotFoundError();
  await db.$transaction(async (tx) => {
    await tx.devlog.update({ where: { id: devlogId }, data: { isHidden: true } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "devlog.hidden", entityType: "Devlog", entityId: devlogId });
  });
}

export async function createSupportRequest(actor: Actor, teamId: string, raw: unknown) {
  const { access, eventName } = await requireWriter(actor, teamId);
  const input = supportSchema.parse(raw);
  const staff = await db.eventMembership.findMany({ where: { eventId: access.team.eventId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] }, user: { isActive: true }, ...(input.instructorId ? { userId: input.instructorId } : {}) }, distinct: ["userId"], select: { user: { select: { email: true } } } });
  if (input.instructorId && !staff.length) throw new ValidationError("Seçilen kişi bu etkinliğin eğitmeni değil.", { instructorId: ["Eğitmen seçin."] });
  return db.$transaction(async (tx) => {
    const request = await tx.supportRequest.create({ data: { teamId, ...input, createdById: actor.id } });
    for (const s of staff) await enqueueEmail(tx, { dedupeKey: `support-new:${request.id}:${s.user.email}`, to: s.user.email, subject: eventName + " · Yeni destek talebi", text: `${input.title}\n\n${env().APP_URL}/support` });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "support.created", entityType: "SupportRequest", entityId: request.id, metadata: { instructorId: input.instructorId } });
    return request;
  });
}

/** Talebi görebilen ve yanıtlayabilen: takım üyeleri, organizatör, atanmış eğitmen; atanmamışsa etkinliğin tüm eğitmenleri. */
async function supportAccess(actor: Actor, requestId: string): Promise<{ access: TeamAccess; request: { id: string; teamId: string; instructorId: string | null; status: "OPEN" | "ANSWERED" | "CLOSED" }; isHelper: boolean }> {
  const request = await db.supportRequest.findUnique({ where: { id: requestId }, select: { id: true, teamId: true, instructorId: true, status: true } });
  if (!request) throw new NotFoundError("Destek talebi bulunamadı.");
  const access = await getTeamAccess(actor, request.teamId);
  const isHelper = access.isStaff && (!request.instructorId || request.instructorId === actor.id);
  if (!access.isMember && !access.isOrganizer && !isHelper) throw new NotFoundError("Destek talebi bulunamadı.");
  return { access, request, isHelper };
}

export async function replySupport(actor: Actor, requestId: string, raw: unknown) {
  const { access, request, isHelper } = await supportAccess(actor, requestId);
  if (request.status === "CLOSED") throw new ConflictError("Kapatılmış talebe yanıt yazılamaz.");
  const { body } = supportReplySchema.parse(raw);
  await db.$transaction(async (tx) => {
    await tx.supportReply.create({ data: { requestId, authorId: actor.id, body } });
    // Eğitmen veya organizatör yanıtlarsa "yanıtlandı"; takım tekrar yazarsa yeniden "açık".
    const status = isHelper || (access.isOrganizer && !access.isMember) ? "ANSWERED" : "OPEN";
    await tx.supportRequest.update({ where: { id: requestId }, data: { status } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "support.replied", entityType: "SupportRequest", entityId: requestId, metadata: { status } });
  });
}

export async function closeSupport(actor: Actor, requestId: string) {
  const { access, request } = await supportAccess(actor, requestId);
  if (!access.isMember && !access.isOrganizer) throw new NotFoundError("Destek talebi bulunamadı.");
  if (request.status === "CLOSED") throw new ConflictError("Talep zaten kapalı.");
  await db.$transaction(async (tx) => {
    await tx.supportRequest.update({ where: { id: requestId }, data: { status: "CLOSED" } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.team.eventId, action: "support.closed", entityType: "SupportRequest", entityId: requestId });
  });
}
