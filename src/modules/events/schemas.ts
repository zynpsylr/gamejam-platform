import { z } from "zod";
import { EVENT_STAFF_ROLES } from "@/config/roles";
import { parseLocalDateTime } from "@/utils/datetime";
import { validateEventDates, type EventDates } from "@/modules/events/lifecycle";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `En fazla ${max} karakter olabilir.`)
    .transform((value) => (value === "" ? null : value));

const slugSchema = z
  .string()
  .trim()
  .min(3, "En az 3 karakter olmalı.")
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Yalnızca küçük harf, rakam ve tire kullanılabilir.");

export const eventGeneralSchema = z.object({
  name: z.string().trim().min(3, "Etkinlik adı en az 3 karakter olmalı.").max(120),
  year: z.number({ error: "Yıl girin." }).int().min(2000, "Geçerli bir yıl girin.").max(2100, "Geçerli bir yıl girin."),
  slug: slugSchema,
  summary: optionalText(300),
  description: optionalText(5000),
  location: optionalText(200),
});
export type EventGeneralInput = z.input<typeof eventGeneralSchema>;

export const createEventSchema = eventGeneralSchema.extend({
  slug: slugSchema.or(z.literal("")).transform((value) => (value === "" ? null : value)),
  copyFromEventId: z.uuid().or(z.literal("")).transform((value) => (value === "" ? null : value)),
});
export type CreateEventInput = z.input<typeof createEventSchema>;

/** datetime-local metni (Türkiye saati) → UTC Date | null */
const localDateTime = z.string().transform((value, ctx) => {
  if (value === "") return null;
  const date = parseLocalDateTime(value);
  if (!date) {
    ctx.addIssue({ code: "custom", message: "Geçerli bir tarih ve saat girin." });
    return z.NEVER;
  }
  return date;
});

export const eventDatesSchema = z
  .object({
    applicationOpensAt: localDateTime,
    applicationClosesAt: localDateTime,
    startsAt: localDateTime,
    endsAt: localDateTime,
  })
  .superRefine((dates, ctx) => {
    for (const [field, message] of Object.entries(validateEventDates(dates as EventDates))) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
  });
export type EventDatesInput = z.input<typeof eventDatesSchema>;

export const eventSettingsSchema = z.object({
  programmerQuota: z.number({ error: "Sayı girin." }).int().min(0, "Negatif olamaz.").max(1000),
  designerQuota: z.number({ error: "Sayı girin." }).int().min(0, "Negatif olamaz.").max(1000),
  contactEmail: z
    .email("Geçerli bir e-posta girin.")
    .or(z.literal(""))
    .transform((value) => (value === "" ? null : value.toLowerCase())),
  contactPhone: optionalText(30),
});
export type EventSettingsInput = z.input<typeof eventSettingsSchema>;

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "#RRGGBB biçiminde bir renk girin.");
const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === "" || /^https:\/\/[^\s]+$/.test(value), "https:// ile başlayan geçerli bir adres girin.")
  .transform((value) => (value === "" ? null : value));

export const eventThemeSchema = z.object({
  primaryColor: hexColor,
  accentColor: hexColor,
  logoUrl: optionalHttpsUrl,
  coverImageUrl: optionalHttpsUrl,
});
export type EventThemeInput = z.input<typeof eventThemeSchema>;

export const eventFaqSchema = z.object({
  question: z.string().trim().min(3, "Soru en az 3 karakter olmalı.").max(300),
  answer: z.string().trim().min(1, "Cevap girin.").max(3000),
  sortOrder: z.number().int().min(0).max(1000),
});
export type EventFaqInput = z.input<typeof eventFaqSchema>;

export const addMemberSchema = z.object({
  email: z.email("Geçerli bir e-posta girin.").transform((value) => value.trim().toLowerCase()),
  role: z.enum(EVENT_STAFF_ROLES, { error: "Rol seçin." }),
});
export type AddMemberInput = z.input<typeof addMemberSchema>;

export const eventListFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type EventListFilter = z.infer<typeof eventListFilterSchema>;
