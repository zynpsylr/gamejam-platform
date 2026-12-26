import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
const optionalUuid = z.uuid().or(z.literal("")).default("").transform((v) => v || null);

export const criterionSchema = z.object({
  name: z.string().trim().min(2, "Ölçüt adını girin.").max(80),
  description: text(300),
  maxScore: z.coerce.number().int().min(1, "1–100 arası girin.").max(100, "1–100 arası girin."),
  weight: z.coerce.number().int().min(1, "1–100 arası girin.").max(100, "1–100 arası girin."),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});
export const assignmentSchema = z.object({ juryId: z.uuid(), gameId: z.uuid(), active: z.boolean() });
export const evaluationSchema = z.object({
  scores: z.record(z.uuid(), z.number().int().nullable()),
  comment: text(4000),
  submit: z.boolean(),
  version: z.coerce.number().int().min(0),
});
export const reasonSchema = z.object({ reason: z.string().trim().min(10, "Gerekçeyi en az 10 karakterle yazın.").max(500) });
export const awardSchema = z.object({
  name: z.string().trim().min(2, "Ödül adını girin.").max(80),
  description: text(300),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  gameId: optionalUuid,
  isActive: z.boolean().default(true),
});
