type Schedule = { competitionStartsAt: Date | null; competitionEndsAt: Date | null; submissionDeadline: Date | null; juryStartsAt: Date | null };

export type SubmissionWindow = { opensAt: Date | null; deadline: Date | null; open: boolean; closed: boolean; juryStarted: boolean };

/**
 * Teslim penceresi: yarışma başlangıcından teslim son tarihine (yoksa yarışma bitişine) kadar.
 * Takvim girilmemişse teslim kapalıdır. Jüri başladıktan sonra nihai sürüm hiç değiştirilemez.
 */
export function submissionWindow(event: Schedule, now = new Date()): SubmissionWindow {
  const deadline = event.submissionDeadline ?? event.competitionEndsAt;
  const opensAt = event.competitionStartsAt;
  const open = !!opensAt && !!deadline && opensAt <= now && now <= deadline;
  return { opensAt, deadline, open, closed: !!deadline && now > deadline, juryStarted: !!event.juryStartsAt && event.juryStartsAt <= now };
}

export const PUBLISH_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ["APPROVED", "REJECTED"],
  REJECTED: ["APPROVED", "PENDING"],
  APPROVED: ["HIDDEN"],
  HIDDEN: ["APPROVED"],
};
