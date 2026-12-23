import "server-only";
import { db, type DbTx } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { discardMaterial, storeMaterial } from "@/lib/storage";
import { formatDateTime } from "@/utils/format";
import { writeAudit } from "@/modules/audit/service";
import { enqueueEmail } from "@/modules/notifications/service";
import { getTrainingAccess, requireEventOrganizer, requireOrganizer, requireTrainingStaff } from "./access";
import { answerSchema, feedbackSchema, materialFileSchema, materialSchema, questionSchema, trainingSchema } from "./schemas";

async function lockEvent(tx: DbTx, eventId: string) {
  await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId } });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
  return event;
}

async function validateTraining(tx: DbTx, event: { id: string; startsAt: Date | null; endsAt: Date | null }, input: ReturnType<typeof trainingSchema.parse>) {
  const errors: Record<string, string[]> = {};
  if (event.startsAt && input.startsAt < new Date(event.startsAt.getTime() - 86_400_000)) errors.startsAt = ["Eğitim, etkinlik başlangıcından önce olamaz."];
  if (event.endsAt && input.endsAt > event.endsAt) errors.endsAt = ["Eğitim, etkinlik bitişinden sonra olamaz."];
  if (input.endsAt.getTime() - input.startsAt.getTime() > 24 * 3_600_000) errors.endsAt = ["Bir eğitim en fazla 24 saat sürebilir; uzun programları oturumlara bölün."];
  if (input.instructors.length) {
    const members = await tx.eventMembership.findMany({ where: { eventId: event.id, userId: { in: input.instructors.map((i) => i.userId) }, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] }, user: { isActive: true } }, select: { userId: true, role: true } });
    if (input.instructors.some((i) => !members.some((m) => m.userId === i.userId && m.role === i.role))) errors.instructors = ["Eğitmenler, etkinlik ekibinde aynı rolle atanmış aktif kişiler olmalı."];
  }
  if (Object.keys(errors).length) throw new ValidationError("Eğitim bilgilerini kontrol edin.", errors);
}

/** Program değişikliği bildirimi: etkinliğin katılımcılarına ve eğitimin eğitmenlerine, kalıcı kuyrukla. */
async function notifyProgramChange(tx: DbTx, trainingId: string, key: string, subject: string, text: string) {
  const training = await tx.training.findUniqueOrThrow({ where: { id: trainingId }, select: { eventId: true, event: { select: { publishStatus: true, name: true } }, instructors: { select: { user: { select: { email: true, isActive: true } } } } } });
  if (training.event.publishStatus !== "PUBLISHED") return 0;
  const participants = await tx.eventMembership.findMany({ where: { eventId: training.eventId, role: "PARTICIPANT", user: { isActive: true } }, select: { user: { select: { email: true } } } });
  const recipients = new Set([...participants.map((p) => p.user.email), ...training.instructors.filter((i) => i.user.isActive).map((i) => i.user.email)]);
  for (const to of recipients) {
    await enqueueEmail(tx, { dedupeKey: key + ":" + to, to, subject: training.event.name + " · " + subject, text: text + "\n\nEğitim programı: " + env().APP_URL + "/trainings/" + trainingId });
  }
  return recipients.size;
}

export async function createTraining(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = trainingSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    await validateTraining(tx, event, input);
    const training = await tx.training.create({
      data: { eventId, title: input.title, description: input.description, location: input.location, startsAt: input.startsAt, endsAt: input.endsAt, instructors: { create: input.instructors } },
    });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "training.created", entityType: "Training", entityId: training.id, metadata: { startsAt: input.startsAt.toISOString(), instructors: input.instructors.length } });
    await notifyProgramChange(tx, training.id, "training-created:" + training.id, "Yeni eğitim: " + training.title, `${training.title} programa eklendi.\nZaman: ${formatDateTime(training.startsAt)} – ${formatDateTime(training.endsAt)}${training.location ? "\nYer: " + training.location : ""}`);
    return training;
  });
}

export async function updateTraining(actor: Actor, trainingId: string, raw: unknown) {
  const access = await getTrainingAccess(actor, trainingId);
  requireOrganizer(access);
  const input = trainingSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const event = await lockEvent(tx, access.training.eventId);
    const previous = await tx.training.findUniqueOrThrow({ where: { id: trainingId }, include: { instructors: true } });
    if (previous.status !== "SCHEDULED") throw new ConflictError("Yalnızca planlanmış eğitimler düzenlenebilir.");
    if (previous.version !== input.version) throw new ConflictError("Eğitim başka biri tarafından değiştirildi. Sayfayı yenileyin.");
    await validateTraining(tx, event, input);
    const updated = await tx.training.update({ where: { id: trainingId, version: input.version }, data: { title: input.title, description: input.description, location: input.location, startsAt: input.startsAt, endsAt: input.endsAt, version: { increment: 1 } } });
    await tx.trainingInstructor.deleteMany({ where: { trainingId, userId: { notIn: input.instructors.map((i) => i.userId) } } });
    for (const i of input.instructors) await tx.trainingInstructor.upsert({ where: { trainingId_userId: { trainingId, userId: i.userId } }, create: { trainingId, ...i }, update: { role: i.role } });
    const scheduleChanged = previous.startsAt.getTime() !== input.startsAt.getTime() || previous.endsAt.getTime() !== input.endsAt.getTime() || previous.location !== input.location;
    await writeAudit(tx, { actorId: actor.id, eventId: previous.eventId, action: "training.updated", entityType: "Training", entityId: trainingId, metadata: { scheduleChanged, from: { startsAt: previous.startsAt.toISOString(), endsAt: previous.endsAt.toISOString(), location: previous.location }, to: { startsAt: input.startsAt.toISOString(), endsAt: input.endsAt.toISOString(), location: input.location } } });
    if (scheduleChanged) {
      await notifyProgramChange(tx, trainingId, "training-change:" + trainingId + ":v" + updated.version, "Program değişikliği: " + updated.title, `${updated.title} eğitiminin zamanı veya yeri değişti.\nYeni zaman: ${formatDateTime(updated.startsAt)} – ${formatDateTime(updated.endsAt)}${updated.location ? "\nYer: " + updated.location : ""}`);
    }
    return updated;
  });
}

export async function cancelTraining(actor: Actor, trainingId: string, rawReason: unknown) {
  const access = await getTrainingAccess(actor, trainingId);
  requireOrganizer(access);
  const reason = questionSchema.shape.body.safeParse(rawReason);
  if (!reason.success) throw new ValidationError("İptal gerekçesini yazın (en az 5 karakter).");
  await db.$transaction(async (tx) => {
    await lockEvent(tx, access.training.eventId);
    const changed = await tx.training.updateMany({ where: { id: trainingId, status: "SCHEDULED" }, data: { status: "CANCELLED", version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Yalnızca planlanmış eğitim iptal edilebilir.");
    await tx.attendanceSession.updateMany({ where: { trainingId }, data: { qrTokenHash: null, qrExpiresAt: null } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "training.cancelled", entityType: "Training", entityId: trainingId, metadata: { reason: reason.data } });
    await notifyProgramChange(tx, trainingId, "training-cancelled:" + trainingId, "İptal: " + access.training.title, `${access.training.title} (${formatDateTime(access.training.startsAt)}) iptal edildi.\nGerekçe: ${reason.data}`);
  });
}

/** Eğitim bittikten sonra organizatör veya eğitmeni tarafından tamamlandı olarak işaretlenir; süre bildirimi bundan sonra yapılır. */
export async function completeTraining(actor: Actor, trainingId: string, now = new Date()) {
  const access = await getTrainingAccess(actor, trainingId);
  requireTrainingStaff(access);
  if (now < access.training.endsAt) throw new ConflictError("Eğitim bitmeden tamamlandı olarak işaretlenemez.");
  await db.$transaction(async (tx) => {
    const changed = await tx.training.updateMany({ where: { id: trainingId, status: "SCHEDULED" }, data: { status: "COMPLETED", version: { increment: 1 } } });
    if (!changed.count) throw new ConflictError("Eğitim planlanmış durumda değil.");
    await tx.attendanceSession.updateMany({ where: { trainingId }, data: { qrTokenHash: null, qrExpiresAt: null } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "training.completed", entityType: "Training", entityId: trainingId });
  });
}

// ---------------------------------------------------------------------------
// Materyal, soru-cevap, geri bildirim
// ---------------------------------------------------------------------------

/** Materyal ya https bağlantısı ya da dosyadır. Dosya verilirse bağlantı alanı boş olmalıdır. */
export async function addMaterial(actor: Actor, trainingId: string, raw: unknown, file: File | null = null) {
  const access = await getTrainingAccess(actor, trainingId);
  requireTrainingStaff(access);
  if (file && (raw as { url?: unknown } | null)?.url) throw new ValidationError("Bir dosya seçin veya bir bağlantı girin (ikisi birden değil).");
  const input = file ? materialFileSchema.parse(raw) : materialSchema.parse(raw);
  const stored = file ? await storeMaterial(file) : null;
  try {
    return await db.$transaction(async (tx) => {
      const material = await tx.trainingMaterial.create({ data: { trainingId, ...input, ...stored, createdById: actor.id } });
      await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "training.material_added", entityType: "TrainingMaterial", entityId: material.id, metadata: { kind: stored ? "file" : "link" } });
      return material;
    });
  } catch (error) {
    if (stored) await discardMaterial(stored.storageKey);
    throw error;
  }
}

export async function setMaterialActive(actor: Actor, materialId: string, active: boolean) {
  const material = await db.trainingMaterial.findUnique({ where: { id: materialId }, select: { trainingId: true } });
  if (!material) throw new NotFoundError();
  const access = await getTrainingAccess(actor, material.trainingId);
  requireTrainingStaff(access);
  await db.$transaction(async (tx) => {
    await tx.trainingMaterial.update({ where: { id: materialId }, data: { isActive: active } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: active ? "training.material_shown" : "training.material_hidden", entityType: "TrainingMaterial", entityId: materialId });
  });
}

export async function askQuestion(actor: Actor, trainingId: string, raw: unknown) {
  const access = await getTrainingAccess(actor, trainingId);
  if (!access.isParticipant && !access.isInstructor && !access.isOrganizer) throw new NotFoundError("Eğitim bulunamadı.");
  if (access.training.status === "CANCELLED") throw new ConflictError("İptal edilen eğitime soru sorulamaz.");
  const input = questionSchema.parse(raw);
  return db.trainingQuestion.create({ data: { trainingId, authorId: actor.id, body: input.body } });
}

export async function answerQuestion(actor: Actor, questionId: string, raw: unknown) {
  const question = await db.trainingQuestion.findUnique({ where: { id: questionId }, select: { trainingId: true, isHidden: true } });
  if (!question) throw new NotFoundError();
  const access = await getTrainingAccess(actor, question.trainingId);
  requireTrainingStaff(access);
  const input = answerSchema.parse(raw);
  return db.trainingAnswer.create({ data: { questionId, authorId: actor.id, body: input.body } });
}

export async function hideQuestion(actor: Actor, questionId: string) {
  const question = await db.trainingQuestion.findUnique({ where: { id: questionId }, select: { trainingId: true } });
  if (!question) throw new NotFoundError();
  const access = await getTrainingAccess(actor, question.trainingId);
  requireTrainingStaff(access);
  await db.$transaction(async (tx) => {
    await tx.trainingQuestion.update({ where: { id: questionId }, data: { isHidden: true } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "training.question_hidden", entityType: "TrainingQuestion", entityId: questionId });
  });
}

/** Katılımcı, eğitim başladıktan sonra tek değerlendirme verir (güncelleyebilir). */
export async function saveFeedback(actor: Actor, trainingId: string, raw: unknown, now = new Date()) {
  const access = await getTrainingAccess(actor, trainingId);
  if (!access.isParticipant) throw new NotFoundError("Eğitim bulunamadı.");
  if (access.training.status === "CANCELLED") throw new ConflictError("İptal edilen eğitim değerlendirilemez.");
  if (now < access.training.startsAt) throw new ConflictError("Eğitim başlamadan değerlendirme yapılamaz.");
  const input = feedbackSchema.parse(raw);
  return db.trainingFeedback.upsert({ where: { trainingId_userId: { trainingId, userId: actor.id } }, create: { trainingId, userId: actor.id, ...input }, update: input });
}
