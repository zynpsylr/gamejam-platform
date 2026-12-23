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

/** Seviye rengi (docs/DESIGN_SYSTEM.md §16): aşama haritasında ve aşama rozetlerinde aynı renk aynı aşamayı anlatır. */
export type LevelTone = "pink" | "orange" | "lime" | "cyan" | "violet";
export const JOURNEY_STEP_TONES = { application: "cyan", training: "orange", team: "pink", jam: "violet", results: "lime" } as const satisfies Record<string, LevelTone>;
export const PHASE_TONES: Record<EventPhase, LevelTone | "neutral"> = {
  PRE_APPLICATION: "neutral",
  APPLICATION: "cyan",
  CANDIDATE_REVIEW: "cyan",
  PARTICIPATION_CONFIRMATION: "cyan",
  TRAINING: "orange",
  TEAM_FORMATION: "pink",
  COMPETITION: "violet",
  JURY_EVALUATION: "lime",
  RESULTS: "lime",
  COMPLETED: "neutral",
};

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
