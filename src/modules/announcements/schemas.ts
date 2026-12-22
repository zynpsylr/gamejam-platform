import { z } from "zod";
import { parseLocalDateTime } from "@/utils/datetime";
import { EMAIL_TEMPLATES } from "@/config/email-templates";

export const AUDIENCE_LABELS = { PUBLIC: "Herkese açık (genel site + tüm ekip)", EVENT_MEMBERS: "Etkinlikteki herkes", PARTICIPANTS: "Katılımcılar", STAFF: "Organizatör ve eğitmenler", JURY: "Jüri" } as const;

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Başlık girin.").max(150),
  body: z.string().trim().min(10, "En az 10 karakter yazın.").max(8000),
  audience: z.enum(["PUBLIC", "EVENT_MEMBERS", "PARTICIPANTS", "STAFF", "JURY"]),
  publishAt: z.string().default("").transform((value, ctx) => {
    if (!value) return null;
    const date = parseLocalDateTime(value);
    if (!date) { ctx.addIssue({ code: "custom", message: "Geçerli bir tarih girin." }); return z.NEVER; }
    return date;
  }),
  sendEmail: z.boolean().default(false),
  pinned: z.boolean().default(false),
  version: z.coerce.number().int().min(0).default(0),
});

export const emailTemplateSchema = z.object({
  key: z.enum(Object.keys(EMAIL_TEMPLATES) as [keyof typeof EMAIL_TEMPLATES, ...(keyof typeof EMAIL_TEMPLATES)[]]),
  subject: z.string().trim().min(3, "Konu girin.").max(200),
  body: z.string().trim().min(10, "Metin girin.").max(8000),
});
