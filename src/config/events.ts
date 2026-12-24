import type { EventPhase, EventPublishStatus } from "@/generated/prisma/enums";

export const PUBLISH_STATUS_LABELS: Record<EventPublishStatus, string> = {
  DRAFT: "Taslak",
  PUBLISHED: "Yayında",
  ARCHIVED: "Arşivlendi",
};

/** Operasyonel aşamaların sırası. Geçiş kuralları modules/events/lifecycle.ts içindedir. */
export const PHASE_ORDER = [
  "PRE_APPLICATION",
  "APPLICATION",
  "CANDIDATE_REVIEW",
  "PARTICIPATION_CONFIRMATION",
  "TRAINING",
  "TEAM_FORMATION",
  "COMPETITION",
  "JURY_EVALUATION",
  "RESULTS",
  "COMPLETED",
] as const satisfies readonly EventPhase[];

export const PHASE_LABELS: Record<EventPhase, string> = {
  PRE_APPLICATION: "Başvuru öncesi",
  APPLICATION: "Başvuru",
  CANDIDATE_REVIEW: "Aday değerlendirme",
  PARTICIPATION_CONFIRMATION: "Katılım onayı",
  TRAINING: "Eğitim",
  TEAM_FORMATION: "Takım oluşturma",
  COMPETITION: "Yarışma",
  JURY_EVALUATION: "Jüri değerlendirmesi",
  RESULTS: "Sonuç",
  COMPLETED: "Tamamlandı",
};
