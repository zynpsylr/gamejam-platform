import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { getTrainingAccess, requireEventOrganizer, requireTrainingStaff } from "@/modules/trainings/access";
import { isBelowRequirement, isQrOpen, summarizeAttendance } from "./rules";

/** Eğitimin yoklama oturumları ve her oturum için katılımcı listesi (yetkili ekranı). */
export async function getTrainingAttendanceSheet(actor: Actor, trainingId: string, now = new Date()) {
  const access = await getTrainingAccess(actor, trainingId);
  requireTrainingStaff(access);
  const [sessions, participants] = await Promise.all([
    db.attendanceSession.findMany({
      where: { trainingId },
      orderBy: { startsAt: "asc" },
      select: {
        id: true, title: true, startsAt: true, qrTokenHash: true, qrExpiresAt: true,
        attendances: {
          select: {
            userId: true, status: true, method: true, checkedInAt: true, note: true,
            history: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, fromStatus: true, toStatus: true, method: true, reason: true, createdAt: true, changedBy: { select: { name: true } } } },
          },
        },
      },
    }),
    db.eventMembership.findMany({ where: { eventId: access.training.eventId, role: "PARTICIPANT" }, orderBy: { user: { name: "asc" } }, select: { user: { select: { id: true, name: true, email: true, isActive: true } } } }),
  ]);
  return {
    access,
    participants: participants.map((p) => p.user),
    sessions: sessions.map(({ qrTokenHash, ...s }) => ({ ...s, qrOpen: isQrOpen({ qrTokenHash, qrExpiresAt: s.qrExpiresAt }, now) })),
  };
}

/** Gerçekleşmiş oturumlar: iptal edilmemiş eğitimlerin başlangıcı geçmiş oturumları. */
export async function heldSessionIds(eventId: string, now: Date) {
  const rows = await db.attendanceSession.findMany({ where: { startsAt: { lte: now }, training: { eventId, status: { not: "CANCELLED" } } }, select: { id: true } });
  return rows.map((r) => r.id);
}

/** Yönetim: etkinlikteki her katılımcının devam oranı ve zorunluluk uyarısı. */
export async function getEventAttendanceReport(actor: Actor, eventId: string, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true, name: true, settings: { select: { minAttendanceRate: true, lateThresholdMinutes: true } } } });
  if (!event) throw new NotFoundError();
  const held = await heldSessionIds(eventId, now);
  const participants = await db.eventMembership.findMany({
    where: { eventId, role: "PARTICIPANT" },
    orderBy: { user: { name: "asc" } },
    select: { user: { select: { id: true, name: true, email: true, attendances: { where: { sessionId: { in: held } }, select: { sessionId: true, status: true } } } } },
  });
  const minRate = event.settings?.minAttendanceRate ?? 70;
  const rows = participants.map(({ user }) => {
    const summary = summarizeAttendance(held, user.attendances);
    return { id: user.id, name: user.name, email: user.email, summary, warning: isBelowRequirement(summary, minRate) };
  });
  return { event, minRate, heldCount: held.length, rows };
}

/** Panel: kullanıcının katılımcı olduğu etkinliklerdeki kendi devam durumu. */
export async function getMyAttendance(actor: Actor, now = new Date()) {
  const memberships = await db.eventMembership.findMany({ where: { userId: actor.id, role: "PARTICIPANT", event: { publishStatus: { not: "DRAFT" } } }, select: { event: { select: { id: true, name: true, settings: { select: { minAttendanceRate: true } } } } } });
  return Promise.all(
    memberships.map(async ({ event }) => {
      const held = await heldSessionIds(event.id, now);
      const records = await db.attendance.findMany({ where: { userId: actor.id, sessionId: { in: held } }, select: { sessionId: true, status: true } });
      const summary = summarizeAttendance(held, records);
      const minRate = event.settings?.minAttendanceRate ?? 70;
      return { eventId: event.id, eventName: event.name, minRate, summary, warning: isBelowRequirement(summary, minRate) };
    }),
  );
}
