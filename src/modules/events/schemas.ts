import { z } from "zod";
import { UPLOAD_URL } from "@/config/uploads";
import { EVENT_STAFF_ROLES } from "@/config/roles";
import { parseLocalDateTime } from "@/utils/datetime";
import { validateEventDates, type EventDates } from "@/modules/events/lifecycle";
import { EventDisplayFont } from "@/generated/prisma/enums";
import { HOME_SECTIONS } from "@/config/home-sections";
import { MIN_TEXT_CONTRAST } from "@/config/event-theme";
import { HEX_COLOR, contrastRatio } from "@/utils/color";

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

/** Kilometre taşları: hepsi isteğe bağlı; girilenler kendi içinde sıralı olmalı. */
export const EVENT_SCHEDULE_FIELDS = [
  ["trainingStartsAt", "Eğitim başlangıcı"],
  ["trainingEndsAt", "Eğitim bitişi"],
  ["creativeInputDeadline", "Yaratıcı girdi son tarihi"],
  ["competitionStartsAt", "Yarışma başlangıcı"],
  ["competitionEndsAt", "Yarışma bitişi"],
  ["submissionDeadline", "Oyun teslim son tarihi"],
  ["juryStartsAt", "Jüri değerlendirme başlangıcı"],
  ["juryEndsAt", "Jüri değerlendirme bitişi"],
  ["resultsAt", "Sonuç açıklama"],
  ["publicVoteStartsAt", "Halk oylaması başlangıcı"],
  ["publicVoteEndsAt", "Halk oylaması bitişi"],
] as const;
type ScheduleKey = (typeof EVENT_SCHEDULE_FIELDS)[number][0];
const SCHEDULE_ORDER: [ScheduleKey, ScheduleKey, string][] = [
  ["trainingStartsAt", "trainingEndsAt", "Eğitim bitişi başlangıçtan sonra olmalı."],
  ["competitionStartsAt", "competitionEndsAt", "Yarışma bitişi başlangıçtan sonra olmalı."],
  ["competitionStartsAt", "submissionDeadline", "Teslim son tarihi yarışma başladıktan sonra olmalı."],
  ["juryStartsAt", "juryEndsAt", "Jüri bitişi başlangıçtan sonra olmalı."],
  ["submissionDeadline", "juryStartsAt", "Jüri değerlendirmesi teslim son tarihinden sonra başlamalı."],
  ["juryEndsAt", "resultsAt", "Sonuçlar jüri değerlendirmesi bittikten sonra açıklanmalı."],
  ["creativeInputDeadline", "competitionStartsAt", "Yaratıcı girdiler yarışmadan önce kapanmalı."],
  ["publicVoteStartsAt", "publicVoteEndsAt", "Halk oylaması bitişi başlangıçtan sonra olmalı."],
  ["submissionDeadline", "publicVoteStartsAt", "Halk oylaması teslim son tarihinden sonra başlamalı."],
];
export const eventScheduleSchema = z
  .object(Object.fromEntries(EVENT_SCHEDULE_FIELDS.map(([k]) => [k, localDateTime])) as Record<ScheduleKey, typeof localDateTime>)
  .superRefine((v, ctx) => {
    for (const [a, b, message] of SCHEDULE_ORDER) {
      const from = v[a] as Date | null;
      const to = v[b] as Date | null;
      if (from && to && from >= to) ctx.addIssue({ code: "custom", path: [b], message });
    }
  });
export type EventScheduleInput = z.input<typeof eventScheduleSchema>;

export const eventSettingsSchema = z.object({
  programmerQuota: z.number({ error: "Sayı girin." }).int().min(0, "Negatif olamaz.").max(1000),
  designerQuota: z.number({ error: "Sayı girin." }).int().min(0, "Negatif olamaz.").max(1000),
  contactEmail: z
    .email("Geçerli bir e-posta girin.")
    .or(z.literal(""))
    .transform((value) => (value === "" ? null : value.toLowerCase())),
  contactPhone: optionalText(30),
  minAttendanceRate: z.number({ error: "Sayı girin." }).int().min(0, "0–100 arası girin.").max(100, "0–100 arası girin.").default(70),
  lateThresholdMinutes: z.number({ error: "Sayı girin." }).int().min(0, "0–120 dakika girin.").max(120, "0–120 dakika girin.").default(15),
  mediaQuotaMb: z.number({ error: "Sayı girin." }).int().min(1, "En az 1 MB.").max(1_000_000, "En fazla 1.000.000 MB.").default(2048),
});
export type EventSettingsInput = z.input<typeof eventSettingsSchema>;

const hexColor = z.string().regex(HEX_COLOR, "#RRGGBB biçiminde bir renk girin.");
/** https bağlantısı veya bu temaya daha önce yüklenmiş görselin adresi (servis, adresin temaya ait olduğunu kontrol eder). */
const optionalImageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === "" || UPLOAD_URL.test(value) || /^https:\/\/[^\s]+$/.test(value), "https:// ile başlayan geçerli bir adres girin.")
  .transform((value) => (value === "" ? null : value));

export const eventThemeSchema = z
  .object({
    primaryColor: hexColor,
    secondaryColor: hexColor,
    accentColor: hexColor,
    backgroundColor: hexColor,
    surfaceColor: hexColor,
    textColor: hexColor,
    displayFont: z.enum(EventDisplayFont, { error: "Font seçin." }),
    mascotImageUrl: optionalImageUrl,
    logoUrl: optionalImageUrl,
    coverImageUrl: optionalImageUrl,
    homeSections: z
      .array(z.enum(HOME_SECTIONS, { error: "Geçersiz bölüm." }))
      .min(1, "En az bir bölüm görünür olmalı.")
      .refine((value) => new Set(value).size === value.length, "Bir bölüm yalnızca bir kez eklenebilir."),
  })
  .superRefine((value, ctx) => {
    // Okunabilirlik: sahne metni hem zemin hem yüzey üzerinde en az 4.5:1 kontrast sağlamalı.
    for (const field of ["backgroundColor", "surfaceColor"] as const) {
      if (!HEX_COLOR.test(value.textColor) || !HEX_COLOR.test(value[field])) continue;
      const ratio = contrastRatio(value.textColor, value[field]);
      if (ratio < MIN_TEXT_CONTRAST) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `Metin rengiyle kontrast ${ratio.toFixed(1)}:1; en az ${MIN_TEXT_CONTRAST}:1 olmalı.`,
        });
      }
    }
  });
export const themeImageFieldSchema = z.enum(["mascotImageUrl", "logoUrl", "coverImageUrl"]);
export type ThemeImageField = z.infer<typeof themeImageFieldSchema>;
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

export const memberVisibilitySchema = z.object({ isPublic: z.boolean() });

/** Herkese açık etkinlik listesi filtresi (URL'den gelir; geçersiz değerler yok sayılır). */
export const publicEventFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  year: z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
  when: z.enum(["current", "past"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type PublicEventFilter = z.infer<typeof publicEventFilterSchema>;
