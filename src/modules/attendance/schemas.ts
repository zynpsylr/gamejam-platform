import { z } from "zod";
import { parseLocalDateTime } from "@/utils/datetime";

export const sessionSchema = z.object({
  title: z.string().trim().min(2, "Oturum adını girin.").max(100),
  startsAt: z.string().transform((value, ctx) => {
    const date = parseLocalDateTime(value);
    if (!date) { ctx.addIssue({ code: "custom", message: "Geçerli bir başlangıç zamanı girin." }); return z.NEVER; }
    return date;
  }),
});
export const qrSchema = z.object({ minutes: z.coerce.number().int().min(1, "1–120 dakika girin.").max(120, "1–120 dakika girin.") });
export const manualAttendanceSchema = z.object({
  userId: z.uuid(),
  status: z.enum(["PRESENT", "LATE", "EXCUSED", "ABSENT"]),
  reason: z.string().trim().max(500).default(""),
});
export const checkInTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Yoklama bağlantısı geçersiz.");
