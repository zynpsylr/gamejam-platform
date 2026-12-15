import { z } from "zod";

const intIn = (min: number, max: number, message: string) => z.coerce.number().int(message).min(min, message).max(max, message);

export const criterionSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Kriter adını girin.").max(100),
  description: z.string().trim().max(500).default(""),
  weight: intIn(1, 100, "Ağırlık 1–100 arasında bir tam sayı olmalı."),
  maxScore: intIn(1, 100, "En yüksek puan 1–100 arasında olmalı."),
  isActive: z.boolean(),
  sortOrder: intIn(0, 1000, "Sıra 0–1000 arasında olmalı."),
});
export type CriterionInput = z.input<typeof criterionSchema>;

export const reviewSchema = z.object({
  scores: z.record(z.uuid(), z.coerce.number().int("Puan tam sayı olmalı.").min(0, "Puan negatif olamaz.")),
  note: z.string().trim().max(4000).default(""),
});
export type ReviewInput = z.input<typeof reviewSchema>;

export const admissionRulesSchema = z.object({
  priorityGrades: z.array(z.coerce.number().int().min(0).max(6)).max(7).transform((grades) => [...new Set(grades)].sort()),
  gradePriorityBonus: intIn(0, 50, "Öncelik puanı 0–50 arasında olmalı."),
  previouslyNotAcceptedBonus: intIn(0, 50, "Öncelik puanı 0–50 arasında olmalı."),
  invitationResponseHours: intIn(1, 720, "Yanıt süresi 1–720 saat arasında olmalı."),
});
export type AdmissionRulesInput = z.input<typeof admissionRulesSchema>;

export const manualDecisionSchema = z
  .object({
    decision: z.enum(["", "ACCEPTED", "WAITLISTED", "REJECTED"]),
    reason: z.string().trim().max(2000).default(""),
    version: z.coerce.number().int().min(1),
  })
  .refine((v) => !v.decision || v.reason.length >= 5, { path: ["reason"], message: "Manuel kararın gerekçesini yazın (en az 5 karakter)." });
export type ManualDecisionInput = z.input<typeof manualDecisionSchema>;

export const categorySchema = z.enum(["PROGRAMMER", "DESIGNER"]);
