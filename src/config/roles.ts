import type { Role } from "@/generated/prisma/enums";

export const ROLE_LABELS: Record<Role, string> = {
  SYSTEM_ADMIN: "Sistem Yöneticisi",
  ORGANIZER: "Organizatör",
  INSTRUCTOR: "Eğitmen",
  ASSISTANT_INSTRUCTOR: "Yardımcı Eğitmen",
  JURY: "Jüri",
  PARTICIPANT: "Katılımcı",
  APPLICANT: "Başvuru Sahibi",
};

/** Kullanıcıya global olarak verilebilen roller. */
export const GLOBAL_ROLES = ["SYSTEM_ADMIN"] as const satisfies readonly Role[];

/** Etkinlik ekibine yönetim panelinden atanabilen roller (katılımcı/başvuru sahibi başvuru akışıyla gelir). */
export const EVENT_STAFF_ROLES = ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY"] as const satisfies readonly Role[];
export type EventStaffRole = (typeof EVENT_STAFF_ROLES)[number];

/** Organizatörün kendi etkinliğine atayabildiği roller. */
export const ORGANIZER_ASSIGNABLE_ROLES = ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY"] as const satisfies readonly EventStaffRole[];

/** Ana sayfa ve etkinlik tanıtımında (izin verilirse) gösterilen ekip rolleri. */
export const PUBLIC_TEAM_ROLES = ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] as const satisfies readonly EventStaffRole[];

/** Herkese açık gösterim izni verilebilen roller. Jüri yalnızca sonuçlar yayınlandıktan sonra gösterilir; katılımcılar hiç gösterilmez. */
export const PUBLISHABLE_ROLES = [...PUBLIC_TEAM_ROLES, "JURY"] as const satisfies readonly EventStaffRole[];
