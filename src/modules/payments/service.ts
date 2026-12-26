import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { getTrainingAccess, requireEventOrganizer, requireNotArchived } from "@/modules/trainings/access";
import { lockEditableEvent } from "@/modules/events/lock";
import { effectiveRate, paymentAmount } from "./calc";
import { durationReportSchema, durationReviewSchema, paymentUpdateSchema, rateSchema } from "./schemas";

/** Ücret tarifesi: değişiklik yeni kayıt olarak eklenir; onaylanmış hakedişler etkilenmez. */
export async function setInstructorRate(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = rateSchema.parse(raw);
  const member = await db.eventMembership.findFirst({ where: { eventId, userId: input.userId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] } }, select: { id: true } });
  if (!member) throw new NotFoundError("Eğitmen bu etkinliğin ekibinde değil.");
  if (input.trainingId && !(await db.training.findFirst({ where: { id: input.trainingId, eventId }, select: { id: true } }))) throw new NotFoundError("Eğitim bulunamadı.");
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    const rate = await tx.instructorRate.create({ data: { eventId, userId: input.userId, trainingId: input.trainingId, hourlyRate: input.hourlyRate, createdById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "payment.rate_set", entityType: "InstructorRate", entityId: rate.id, metadata: { userId: input.userId, trainingId: input.trainingId, hourlyRate: input.hourlyRate } });
    return rate;
  });
}

/** Eğitmen kendi gerçekleşen süresini, eğitim tamamlandıktan sonra bildirir. Onaylanmış süre değiştirilemez. */
export async function reportDuration(actor: Actor, trainingId: string, raw: unknown) {
  const access = await getTrainingAccess(actor, trainingId);
  if (!access.isInstructor) throw new NotFoundError("Eğitim bulunamadı.");
  requireNotArchived(access);
  if (access.training.status !== "COMPLETED") throw new ConflictError("Süre, eğitim tamamlandı olarak işaretlendikten sonra bildirilebilir.");
  const input = durationReportSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const existing = await tx.trainingDurationApproval.findUnique({ where: { trainingId_instructorId: { trainingId, instructorId: actor.id } } });
    if (existing?.status === "APPROVED") throw new ConflictError("Onaylanmış süre değiştirilemez.");
    const data = { reportedMinutes: input.minutes, instructorNote: input.note, reportedAt: new Date(), status: "REPORTED" as const, approvedMinutes: null, reviewedById: null, reviewedAt: null, reviewNote: null };
    const approval = existing ? await tx.trainingDurationApproval.update({ where: { id: existing.id }, data }) : await tx.trainingDurationApproval.create({ data: { trainingId, instructorId: actor.id, ...data } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "payment.duration_reported", entityType: "TrainingDurationApproval", entityId: approval.id, metadata: { minutes: input.minutes } });
    return approval;
  });
}

/**
 * Organizatör onayı: onay anındaki ücret dondurulur ve hakediş kaydı aynı transaction'da oluşur. */
export async function reviewDuration(actor: Actor, approvalId: string, raw: unknown, now = new Date()) {
  const approval = await db.trainingDurationApproval.findUnique({ where: { id: approvalId }, select: { id: true, trainingId: true, instructorId: true, training: { select: { eventId: true } } } });
  if (!approval) throw new NotFoundError();
  const eventId = approval.training.eventId;
  await requireEventOrganizer(actor, eventId);
  const input = durationReviewSchema.parse(raw);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    const changed = await tx.trainingDurationApproval.updateMany({
      where: { id: approvalId, status: "REPORTED" },
      data: { status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED", approvedMinutes: input.decision === "APPROVE" ? input.approvedMinutes! : null, reviewedById: actor.id, reviewedAt: now, reviewNote: input.note || null },
    });
    if (!changed.count) throw new ConflictError("Bu süre bildirimi zaten değerlendirildi.");
    let payment = null;
    if (input.decision === "APPROVE") {
      const rates = await tx.instructorRate.findMany({ where: { eventId, userId: approval.instructorId }, select: { trainingId: true, hourlyRate: true, createdAt: true } });
      const rate = effectiveRate(rates, approval.trainingId, now);
      if (!rate) throw new ConflictError("Bu eğitmen için önce saatlik ücret tanımlayın.");
      payment = await tx.instructorPayment.create({ data: { eventId, userId: approval.instructorId, trainingId: approval.trainingId, approvalId, minutes: input.approvedMinutes!, hourlyRate: rate, amount: paymentAmount(input.approvedMinutes!, rate) } });
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: input.decision === "APPROVE" ? "payment.duration_approved" : "payment.duration_rejected", entityType: "TrainingDurationApproval", entityId: approvalId, metadata: { minutes: input.approvedMinutes ?? null, hourlyRate: payment?.hourlyRate.toString() ?? null, amount: payment?.amount.toString() ?? null } });
    return payment;
  });
}

/** Hakediş akışı: ödeme bekliyor → onaylandı → ödendi. Ödenmemiş kayıt gerekçeyle iptal edilebilir; ödenen kayıt değişmez. */
const PAYMENT_TRANSITIONS = {
  APPROVED: { from: ["PENDING"], action: "payment.approved", error: "Yalnızca ödeme bekleyen hakediş onaylanabilir." },
  PAID: { from: ["APPROVED"], action: "payment.paid", error: "Yalnızca onaylanmış hakediş ödendi olarak işaretlenebilir." },
  CANCELLED: { from: ["PENDING", "APPROVED"], action: "payment.cancelled", error: "Yalnızca ödenmemiş hakediş iptal edilebilir." },
} as const;

export async function updatePaymentStatus(actor: Actor, paymentId: string, raw: unknown, now = new Date()) {
  const payment = await db.instructorPayment.findUnique({ where: { id: paymentId }, select: { eventId: true, approvalId: true } });
  if (!payment) throw new NotFoundError();
  await requireEventOrganizer(actor, payment.eventId);
  const input = paymentUpdateSchema.parse(raw);
  const transition = PAYMENT_TRANSITIONS[input.status];
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, payment.eventId);
    const changed = await tx.instructorPayment.updateMany({ where: { id: paymentId, status: { in: [...transition.from] } }, data: { status: input.status, paidAt: input.status === "PAID" ? now : null, note: input.note || null } });
    if (!changed.count) throw new ConflictError(transition.error);
    // Düzeltme: iptal edilen hakedişin süre onayı yeniden açılır; eğitmen süreyi tekrar bildirir, organizatör yeniden onaylar.
    if (input.status === "CANCELLED") await tx.trainingDurationApproval.update({ where: { id: payment.approvalId }, data: { status: "REJECTED", reviewNote: "Hakediş iptal edildi: " + input.note, reviewedById: actor.id, reviewedAt: now } });
    await writeAudit(tx, { actorId: actor.id, eventId: payment.eventId, action: transition.action, entityType: "InstructorPayment", entityId: paymentId, metadata: { note: input.note || null } });
  });
}
