import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
export const KIND_LABELS = { PARTICIPATION: "Katılım", ATTENDANCE: "Eğitim devamı", AWARD: "Ödül", INSTRUCTOR: "Eğitmenlik", JURY: "Jüri üyeliği", ORGANIZER: "Organizasyon" } as const;
export const TEMPLATE_VARS = ["ad", "etkinlik", "rol", "odul", "tarih"] as const;

export const templateSchema = z.object({
  name: z.string().trim().min(2, "Şablon adını girin.").max(100),
  kind: z.enum(["PARTICIPATION", "ATTENDANCE", "AWARD", "INSTRUCTOR", "JURY", "ORGANIZER"]),
  title: z.string().trim().min(3, "Sertifika başlığını girin.").max(80),
  body: z.string().trim().min(10, "Metni girin.").max(800).refine((v) => [...v.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].every((m) => (TEMPLATE_VARS as readonly string[]).includes(m[1])), "Yalnızca {{ad}}, {{etkinlik}}, {{rol}}, {{odul}}, {{tarih}} kullanılabilir."),
  signatory1Name: text(80), signatory1Title: text(80), signatory2Name: text(80), signatory2Title: text(80),
  isActive: z.boolean().default(true),
  version: z.coerce.number().int().min(0).default(0),
});
export const revokeSchema = z.object({ reason: z.string().trim().min(10, "İptal gerekçesini en az 10 karakterle yazın.").max(500) });
export const verifyLookupSchema = z.object({ code: z.string().trim().toUpperCase().regex(/^(BAUN-\d{4}-\d{6}|[A-Z2-7]{20})$/, "Belge numarasını veya doğrulama kodunu kontrol edin.") });

export const DEFAULT_TEMPLATES = [
  { name: "Katılım belgesi", kind: "PARTICIPATION", title: "Katılım Belgesi", body: "{{ad}}, {{etkinlik}} etkinliğine katılımcı olarak katılmış ve Game Jam sürecini tamamlamıştır." },
  { name: "Eğitim devam belgesi", kind: "ATTENDANCE", title: "Eğitim Belgesi", body: "{{ad}}, {{etkinlik}} kapsamındaki oyun geliştirme eğitimlerine gerekli devam koşulunu sağlayarak katılmıştır." },
  { name: "Ödül belgesi", kind: "AWARD", title: "Başarı Belgesi", body: "{{ad}}, {{etkinlik}} Game Jam yarışmasında takımıyla birlikte “{{odul}}” ödülünü kazanmıştır." },
  { name: "Eğitmen teşekkür belgesi", kind: "INSTRUCTOR", title: "Teşekkür Belgesi", body: "{{ad}}, {{etkinlik}} etkinliğinde {{rol}} olarak verdiği katkılar için teşekkür ederiz." },
  { name: "Jüri teşekkür belgesi", kind: "JURY", title: "Teşekkür Belgesi", body: "{{ad}}, {{etkinlik}} Game Jam yarışmasında jüri üyesi olarak görev almıştır." },
] as const;

export function fillTemplate(body: string, vars: Record<(typeof TEMPLATE_VARS)[number], string>) {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, name: string) => (name in vars ? vars[name as keyof typeof vars] : m));
}
