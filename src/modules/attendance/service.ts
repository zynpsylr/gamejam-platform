import "server-only";
import { createHash, randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { getTrainingAccess, requireNotArchived, requireTrainingStaff } from "@/modules/trainings/access";
import { enqueueEmail } from "@/modules/notifications/service";
import { getEventAttendanceReport } from "./queries";
import { checkInStatus, isQrOpen } from "./rules";
import { checkInTokenSchema, manualAttendanceSchema, qrSchema, sessionSchema } from "./schemas";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const checkInUrl = (token: string) => env().APP_URL + "/attend?t=" + token;

async function sessionAccess(actor: Actor, sessionId: string) {
  const session = await db.attendanceSession.findUnique({ where: { id: sessionId }, select: { id: true, trainingId: true, startsAt: true } });
  if (!session) throw new NotFoundError("Yoklama oturumu bulunamadı.");
  const access = await getTrainingAccess(actor, session.trainingId);
  requireTrainingStaff(access);
  requireNotArchived(access);
  return { session, access };
}

export async function createSession(actor: Actor, trainingId: string, raw: unknown) {
  const access = await getTrainingAccess(actor, trainingId);
  requireTrainingStaff(access);
  requireNotArchived(access);
  if (access.training.status === "CANCELLED") throw new ConflictError("İptal edilen eğitimde yoklama alınamaz.");
  const input = sessionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const session = await tx.attendanceSession.create({ data: { trainingId, title: input.title, startsAt: input.startsAt, createdById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "attendance.session_created", entityType: "AttendanceSession", entityId: session.id });
    return session;
  });
}

/**
 * Süreli QR açar: her açılışta yeni rastgele token üretilir, önceki kod geçersiz olur. Token yalnızca özetiyle saklanır;
 * bağlantı ve QR görseli yalnızca bu yanıtta döner.
 */
export async function openQr(actor: Actor, sessionId: string, raw: unknown, now = new Date()) {
  const { access } = await sessionAccess(actor, sessionId);
  if (access.training.status !== "SCHEDULED") throw new ConflictError("Yalnızca planlanmış eğitimde QR yoklama açılabilir.");
  const { minutes } = qrSchema.parse(raw);
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + minutes * 60_000);
  await db.$transaction(async (tx) => {
    await tx.attendanceSession.update({ where: { id: sessionId }, data: { qrTokenHash: hash(token), qrExpiresAt: expiresAt } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "attendance.qr_opened", entityType: "AttendanceSession", entityId: sessionId, metadata: { minutes } });
  });
  const url = checkInUrl(token);
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  return { url, svg, expiresAt };
}

export async function closeQr(actor: Actor, sessionId: string) {
  const { access } = await sessionAccess(actor, sessionId);
  await db.$transaction(async (tx) => {
    await tx.attendanceSession.update({ where: { id: sessionId }, data: { qrTokenHash: null, qrExpiresAt: null } });
    await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "attendance.qr_closed", entityType: "AttendanceSession", entityId: sessionId });
  });
}

/** Katılımcının QR ile yoklaması. Süresi dolmuş kod ve aynı oturuma ikinci kayıt reddedilir. */
export async function checkIn(actor: Actor, rawToken: unknown, now = new Date()) {
  const parsed = checkInTokenSchema.safeParse(rawToken);
  if (!parsed.success) throw new ValidationError("Yoklama bağlantısı geçersiz.");
  const session = await db.attendanceSession.findUnique({
    where: { qrTokenHash: hash(parsed.data) },
    select: { id: true, title: true, startsAt: true, qrTokenHash: true, qrExpiresAt: true, training: { select: { id: true, title: true, status: true, eventId: true, event: { select: { publishStatus: true, settings: { select: { lateThresholdMinutes: true } } } } } } },
  });
  if (!session || !isQrOpen(session, now) || session.training.status !== "SCHEDULED" || session.training.event.publishStatus === "ARCHIVED") throw new ConflictError("Yoklama kodunun süresi dolmuş veya kod geçersiz. Eğitmenden yeni kod isteyin.");
  const participant = await db.eventMembership.findFirst({ where: { eventId: session.training.eventId, userId: actor.id, role: "PARTICIPANT" }, select: { id: true } });
  if (!participant) throw new ConflictError("Bu etkinliğin katılımcısı değilsin; yoklama yalnızca katılımcılar içindir.");
  const status = checkInStatus(session.startsAt, now, session.training.event.settings?.lateThresholdMinutes ?? 15);
  try {
    await db.$transaction(async (tx) => {
      const attendance = await tx.attendance.create({ data: { sessionId: session.id, userId: actor.id, status, method: "QR", checkedInAt: now } });
      await tx.attendanceHistory.create({ data: { attendanceId: attendance.id, toStatus: status, method: "QR", changedById: actor.id } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Bu oturum için yoklaman zaten alındı.");
    throw error;
  }
  return { status, trainingTitle: session.training.title, sessionTitle: session.title, trainingId: session.training.id };
}

/** Yetkili manuel yoklama. Var olan kaydı değiştirmek gerekçe ister; her değişiklik geçmişe yazılır. */
export async function setManualAttendance(actor: Actor, sessionId: string, raw: unknown) {
  const { access } = await sessionAccess(actor, sessionId);
  if (access.training.status === "CANCELLED") throw new ConflictError("İptal edilen eğitimde yoklama alınamaz.");
  const input = manualAttendanceSchema.parse(raw);
  const participant = await db.eventMembership.findFirst({ where: { eventId: access.training.eventId, userId: input.userId, role: "PARTICIPANT" }, select: { id: true } });
  if (!participant) throw new NotFoundError("Katılımcı bulunamadı.");
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM attendance_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const existing = await tx.attendance.findUnique({ where: { sessionId_userId: { sessionId, userId: input.userId } } });
    if (existing && existing.status === input.status) return;
    if (existing && input.reason.length < 3) throw new ValidationError("Yoklama düzeltmesi için gerekçe yazın.", { reason: ["Gerekçe zorunlu."] });
    const attendance = existing
      ? await tx.attendance.update({ where: { id: existing.id }, data: { status: input.status, method: "MANUAL", note: input.reason || null } })
      : await tx.attendance.create({ data: { sessionId, userId: input.userId, status: input.status, method: "MANUAL", note: input.reason || null } });
    await tx.attendanceHistory.create({ data: { attendanceId: attendance.id, fromStatus: existing?.status ?? null, toStatus: input.status, method: "MANUAL", reason: input.reason || null, changedById: actor.id } });
    if (existing) await writeAudit(tx, { actorId: actor.id, eventId: access.training.eventId, action: "attendance.corrected", entityType: "Attendance", entityId: attendance.id, metadata: { from: existing.status, to: input.status, reason: input.reason } });
  });
}

/** Devam koşulunu karşılamayan katılımcılara uyarı e-postası kuyruğa alır (aynı gün içinde tekrar göndermez). */
export async function sendAttendanceWarnings(actor: Actor, eventId: string, now = new Date()) {
  const report = await getEventAttendanceReport(actor, eventId, now);
  const day = now.toISOString().slice(0, 10);
  const warned = report.rows.filter((r) => r.warning);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    for (const row of warned) {
      await enqueueEmail(tx, {
        dedupeKey: `attendance-warning:${eventId}:${row.id}:${day}`,
        to: row.email,
        subject: report.event.name + " · Devam durumu uyarısı",
        text: `Merhaba ${row.name},\n\nŞu ana kadarki devam oranın %${row.summary.rate}. Etkinlik için zorunlu devam oranı %${report.minRate}.\nKatılmadığın oturum sayısı: ${row.summary.absent}.\n\nDevam durumunu panelinden takip edebilirsin: ${env().APP_URL}/dashboard`,
      });
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: "attendance.warnings_sent", entityType: "Event", entityId: eventId, metadata: { warned: warned.length } });
    return { warned: warned.length };
  });
}
