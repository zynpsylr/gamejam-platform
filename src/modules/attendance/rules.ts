/**
 * Yoklama kuralları (saf fonksiyonlar; birim testlidir).
 * Devam oranı = katıldığı (zamanında + geç) oturum / (gerçekleşmiş oturum − mazeretli oturum).
 * Kaydı olmayan gerçekleşmiş oturum mazeretsiz devamsızlık sayılır.
 */
import type { AttendanceStatus } from "@/generated/prisma/enums";

/** QR ile girişte durum: başlangıçtan itibaren eşik dakikası içinde zamanında, sonrası geç. */
export function checkInStatus(sessionStartsAt: Date, now: Date, lateThresholdMinutes: number): "PRESENT" | "LATE" {
  return now.getTime() <= sessionStartsAt.getTime() + lateThresholdMinutes * 60_000 ? "PRESENT" : "LATE";
}

/** QR kullanılabilir mi: açık ve süresi dolmamış. */
export function isQrOpen(session: { qrTokenHash: string | null; qrExpiresAt: Date | null }, now: Date): boolean {
  return !!session.qrTokenHash && !!session.qrExpiresAt && session.qrExpiresAt > now;
}

export type AttendanceSummary = { held: number; present: number; late: number; excused: number; absent: number; rate: number | null };

export function summarizeAttendance(heldSessionIds: string[], records: { sessionId: string; status: AttendanceStatus }[]): AttendanceSummary {
  const bySession = new Map(records.map((r) => [r.sessionId, r.status]));
  const summary: AttendanceSummary = { held: heldSessionIds.length, present: 0, late: 0, excused: 0, absent: 0, rate: null };
  for (const id of heldSessionIds) {
    const status = bySession.get(id) ?? "ABSENT";
    if (status === "PRESENT") summary.present += 1;
    else if (status === "LATE") summary.late += 1;
    else if (status === "EXCUSED") summary.excused += 1;
    else summary.absent += 1;
  }
  const denominator = summary.held - summary.excused;
  summary.rate = denominator > 0 ? Math.round(((summary.present + summary.late) / denominator) * 1000) / 10 : null;
  return summary;
}

/** Devam zorunluluğunun altında mı (henüz gerçekleşen oturum yoksa uyarı yok). */
export function isBelowRequirement(summary: AttendanceSummary, minRate: number): boolean {
  return summary.rate !== null && summary.rate < minRate;
}
