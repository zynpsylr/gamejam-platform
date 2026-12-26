import type { AttendanceStatus, DurationApprovalStatus, PaymentStatus, Role, TrainingStatus } from "@/generated/prisma/enums";

export const TRAINING_STATUS_LABELS: Record<TrainingStatus, string> = { SCHEDULED: "Planlandı", COMPLETED: "Tamamlandı", CANCELLED: "İptal edildi" };
export const TRAINING_STATUS_TONES = { SCHEDULED: "primary", COMPLETED: "success", CANCELLED: "danger" } as const;
export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = { PRESENT: "Katıldı", LATE: "Geç katıldı", EXCUSED: "Mazeretli", ABSENT: "Katılmadı" };
export const ATTENDANCE_STATUS_TONES = { PRESENT: "success", LATE: "warning", EXCUSED: "neutral", ABSENT: "danger" } as const;
export const DURATION_STATUS_LABELS: Record<DurationApprovalStatus, string> = { REPORTED: "Onay bekliyor", APPROVED: "Onaylandı", REJECTED: "Reddedildi" };
export const DURATION_STATUS_TONES = { REPORTED: "warning", APPROVED: "success", REJECTED: "danger" } as const;
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = { PENDING: "Ödeme bekliyor", APPROVED: "Onaylandı", PAID: "Ödendi", CANCELLED: "İptal edildi" };
export const PAYMENT_STATUS_TONES = { PENDING: "warning", APPROVED: "primary", PAID: "success", CANCELLED: "danger" } as const;
export const INSTRUCTOR_ROLE_LABELS: Partial<Record<Role, string>> & Record<"INSTRUCTOR" | "ASSISTANT_INSTRUCTOR", string> = { INSTRUCTOR: "Eğitmen", ASSISTANT_INSTRUCTOR: "Yardımcı eğitmen" };
