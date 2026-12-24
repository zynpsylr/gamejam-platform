import { z } from "zod";
import { OPTIONAL_APPLICATION_KEYS, RESERVED_APPLICATION_KEYS } from "@/config/application-fields";

export const applicationEmailSchema = z.string().trim().toLowerCase().pipe(z.email("Geçerli bir üniversite e-postası girin.")).pipe(z.string().max(254));
const url = z.string().trim().max(500).refine(v => !v || (() => { try { return new URL(v).protocol === "https:"; } catch { return false; } })(), "https:// ile başlayan geçerli bir adres girin.");
export const applicationSchema = z.object({
  fullName: z.string().trim().min(3, "Ad ve soyadınızı girin.").max(120),
  studentNumber: z.string().trim().regex(/^\d{6,20}$/, "6–20 haneli öğrenci numaranızı girin."),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{10,24}$/, "Geçerli bir telefon numarası girin."),
  facultyId: z.uuid("Fakülte veya yüksekokul seçin."),
  departmentId: z.uuid().or(z.literal("")),
  departmentName: z.string().trim().max(150).default(""),
  grade: z.union([z.number(), z.string().regex(/^[0-6]$/, "Sınıf seçin.")]).transform(Number).pipe(z.number().int().min(0).max(6)),
  gpa: z.string().trim().transform(v => v.replace(",", ".")).pipe(z.string().regex(/^\d(?:\.\d{1,2})?$/, "0–4 arasında, en fazla iki ondalıklı not ortalaması girin.")).transform(Number).pipe(z.number().min(0).max(4, "Not ortalaması en fazla 4 olabilir.")),
  category: z.enum(["PROGRAMMER", "DESIGNER"], { error: "Kategori seçin." }),
  github: url.default(""),
  portfolio: url.default(""),
  hasGameExperience: z.enum(["", "yes", "no"]).default("").transform(v => v === "" ? null : v === "yes"),
  technologies: z.string().trim().max(2000).default(""),
  motivation: z.string().trim().max(4000).default(""),
  version: z.coerce.number().int().min(0).default(0),
  answers: z.record(z.string().max(40), z.string().trim().max(4000)).default({}),
}).superRefine((v, ctx) => {
  if (!v.departmentId && v.departmentName.length < 3) ctx.addIssue({ code: "custom", path: ["departmentName"], message: "Bölüm seçin veya bölümünüzün adını yazın." });
  if (v.github) { try { if (new URL(v.github).hostname !== "github.com") ctx.addIssue({ code: "custom", path: ["github"], message: "github.com profil adresinizi girin." }); } catch { /* handled above */ } }
});
export type ApplicationFormInput = z.input<typeof applicationSchema>;

/** Yönetim listesi filtresi (URL'den gelir; geçersiz değerler yok sayılır). */
export const applicationListFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  category: z.enum(["PROGRAMMER", "DESIGNER"]).optional().catch(undefined),
  student: z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional().catch(undefined),
  status: z.enum(["SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "WAITLISTED", "REJECTED"]).optional().catch(undefined),
  faculty: z.uuid().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type ApplicationListFilter = z.infer<typeof applicationListFilterSchema>;

export const settingsSchema = z.object({ isEnabled: z.boolean(), allowedEmailDomains: z.array(z.string().trim().toLowerCase().regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/, "Geçerli e-posta alan adı girin.")).min(1).max(5) });
export const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9_]{1,39}$/, "İngilizce harflerle başlayan bir alan anahtarı girin.").refine(k => !RESERVED_APPLICATION_KEYS.includes(k), "Temel başvuru alanları değiştirilemez."),
  label: z.string().trim().min(2).max(150),
  type: z.enum(["TEXT", "LONG_TEXT", "SELECT", "BOOLEAN", "NUMBER"]),
  required: z.boolean(), isActive: z.boolean(),
  options: z.array(z.string().trim().min(1).max(150)).max(30).default([]),
  sortOrder: z.coerce.number().int().min(0).max(1000),
}).superRefine((v, ctx) => {
  if (v.type === "SELECT" && !v.options.length) ctx.addIssue({ code: "custom", path: ["options"], message: "En az bir seçenek ekleyin." });
  const expected = v.key === "hasGameExperience" ? "BOOLEAN" : ["technologies", "motivation"].includes(v.key) ? "LONG_TEXT" : "TEXT";
  if ((OPTIONAL_APPLICATION_KEYS as readonly string[]).includes(v.key) && v.type !== expected) ctx.addIssue({ code: "custom", path: ["type"], message: "Bu temel isteğe bağlı alanın türü değiştirilemez." });
});
export const studentReviewSchema = z.object({ status: z.enum(["PENDING", "VERIFIED", "REJECTED"]), note: z.string().trim().max(2000), version: z.coerce.number().int().min(1) }).refine(v => v.status !== "REJECTED" || v.note.length >= 5, { path: ["note"], message: "Doğrulanamama gerekçesini yazın." });
export const resultSchema = z.object({ status: z.enum(["ACCEPTED", "WAITLISTED", "REJECTED"]), message: z.string().trim().min(5).max(2000), version: z.coerce.number().int().min(1) });
