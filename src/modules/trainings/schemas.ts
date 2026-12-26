import { z } from "zod";
import { parseLocalDateTime } from "@/utils/datetime";

const localDate = (label: string) =>
  z.string().transform((value, ctx) => {
    const date = parseLocalDateTime(value);
    if (!date) { ctx.addIssue({ code: "custom", message: label + " için geçerli bir tarih ve saat girin." }); return z.NEVER; }
    return date;
  });
const optional = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
const httpsUrl = z.string().trim().max(500).regex(/^https:\/\/[^\s]+$/, "https:// ile başlayan geçerli bir adres girin.");

export const trainingSchema = z
  .object({
    title: z.string().trim().min(3, "Eğitim başlığını girin.").max(150),
    description: optional(4000),
    location: optional(200),
    startsAt: localDate("Başlangıç"),
    endsAt: localDate("Bitiş"),
    instructors: z.array(z.object({ userId: z.uuid(), role: z.enum(["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"]) })).max(10).default([]),
    version: z.coerce.number().int().min(0).default(0),
  })
  .refine((v) => v.startsAt < v.endsAt, { path: ["endsAt"], message: "Bitiş, başlangıçtan sonra olmalı." })
  .refine((v) => new Set(v.instructors.map((i) => i.userId)).size === v.instructors.length, { path: ["instructors"], message: "Aynı kişi iki kez eklenemez." });
export type TrainingInput = z.input<typeof trainingSchema>;

const materialTitle = z.string().trim().min(2, "Materyal adını girin.").max(150);
export const materialSchema = z.object({ title: materialTitle, url: httpsUrl });
export const materialFileSchema = z.object({ title: materialTitle });
export const questionSchema = z.object({ body: z.string().trim().min(5, "Sorunu en az 5 karakterle yaz.").max(2000) });
export const answerSchema = z.object({ body: z.string().trim().min(2, "Yanıtı yazın.").max(4000) });
export const feedbackSchema = z.object({ rating: z.coerce.number().int().min(1, "1–5 arası puan verin.").max(5, "1–5 arası puan verin."), comment: optional(2000) });
