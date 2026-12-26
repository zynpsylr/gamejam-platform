import { z } from "zod";
import { parseLocalDateTime } from "@/utils/datetime";

const optionalDate = z.string().default("").transform((value, ctx) => {
  if (!value) return null;
  const date = parseLocalDateTime(value);
  if (!date) { ctx.addIssue({ code: "custom", message: "Geçerli bir tarih ve saat girin." }); return z.NEVER; }
  return date;
});
const requiredDate = optionalDate.refine((d) => d !== null, "Tarih girin.");
const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);

export const competitionSchema = z.object({
  theme: text(120),
  themeDescription: text(2000),
  themeRevealAt: optionalDate,
  rules: text(8000),
  version: z.coerce.number().int().min(0),
});
export const extensionSchema = z
  .object({ competitionEndsAt: requiredDate, submissionDeadline: requiredDate, reason: z.string().trim().min(5, "Uzatma gerekçesini yazın.").max(500) })
  .refine((v) => v.competitionEndsAt! <= v.submissionDeadline!, { path: ["submissionDeadline"], message: "Teslim son tarihi yarışma bitişinden önce olamaz." });
