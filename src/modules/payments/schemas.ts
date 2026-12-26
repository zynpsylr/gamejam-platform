import { z } from "zod";

export const rateSchema = z.object({
  userId: z.uuid("Eğitmen seçin."),
  trainingId: z.uuid().or(z.literal("")).default("").transform((v) => v || null),
  hourlyRate: z.string().trim().transform((v) => v.replace(",", ".")).pipe(z.string().regex(/^\d{1,8}(?:\.\d{1,2})?$/, "Saatlik ücreti en fazla iki ondalıkla girin (ör. 750,00).")),
});
export const durationReportSchema = z.object({
  minutes: z.coerce.number().int("Dakikayı tam sayı girin.").min(1, "1–1440 dakika girin.").max(1440, "1–1440 dakika girin."),
  note: z.string().trim().max(1000).default("").transform((v) => v || null),
});
export const durationReviewSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    approvedMinutes: z.coerce.number().int().min(0).max(1440).optional(),
    note: z.string().trim().max(1000).default(""),
  })
  .refine((v) => v.decision === "REJECT" || v.approvedMinutes !== undefined, { path: ["approvedMinutes"], message: "Onaylanan süreyi girin." })
  .refine((v) => v.decision === "APPROVE" || v.note.length >= 5, { path: ["note"], message: "Ret gerekçesini yazın." });
export const paymentUpdateSchema = z
  .object({ status: z.enum(["APPROVED", "PAID", "CANCELLED"]), note: z.string().trim().max(1000).default("") })
  .refine((v) => v.status !== "CANCELLED" || v.note.length >= 5, { path: ["note"], message: "İptal gerekçesini yazın." });
