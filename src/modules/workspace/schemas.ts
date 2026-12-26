import { z } from "zod";
import { parseLocalDateTime } from "@/utils/datetime";

/** Sunucu sayfaları da kullanır: "use client" dosyasından alınan sabit sunucuda boş görünür. */
export const TASK_STATUS_LABELS = { TODO: "Yapılacak", IN_PROGRESS: "Devam ediyor", DONE: "Tamamlandı" } as const;

const optionalDate = z.string().default("").transform((value, ctx) => {
  if (!value) return null;
  const date = parseLocalDateTime(value);
  if (!date) { ctx.addIssue({ code: "custom", message: "Geçerli bir tarih girin." }); return z.NEVER; }
  return date;
});
const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Görev başlığını girin.").max(150),
  description: text(2000),
  assigneeId: z.uuid().or(z.literal("")).default("").transform((v) => v || null),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
  dueAt: optionalDate,
  version: z.coerce.number().int().min(0).default(0),
});
export const devlogSchema = z.object({
  title: z.string().trim().min(3, "Başlık girin.").max(150),
  body: z.string().trim().min(10, "En az 10 karakter yazın.").max(8000),
  imageUrl: z.string().trim().max(500).default("").refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), "https:// ile başlayan bir görsel adresi girin.").transform((v) => v || null),
});
export const supportSchema = z.object({
  title: z.string().trim().min(3, "Başlık girin.").max(150),
  description: z.string().trim().min(10, "Sorunu en az 10 karakterle anlatın.").max(4000),
  instructorId: z.uuid().or(z.literal("")).default("").transform((v) => v || null),
});
export const supportReplySchema = z.object({ body: z.string().trim().min(2, "Yanıt yazın.").max(4000) });
