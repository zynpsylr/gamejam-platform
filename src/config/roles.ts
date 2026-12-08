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

/** Herkese açık sitede (izin verilirse) gösterilebilen ekip rolleri. Jüri ve katılımcılar gösterilmez. */
export const PUBLIC_TEAM_ROLES = ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] as const satisfies readonly EventStaffRole[];
