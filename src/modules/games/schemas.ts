import { z } from "zod";

/** Sunucu sayfaları da kullanır: "use client" dosyasından alınan sabit sunucuda boş görünür. */
export const PUBLISH_LABELS = { PENDING: "Yayın onayı bekliyor", APPROVED: "Yayında", REJECTED: "Reddedildi", HIDDEN: "Gizlendi" } as const;
export const PUBLISH_TONES = { PENDING: "warning", APPROVED: "success", REJECTED: "danger", HIDDEN: "neutral" } as const;

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
const httpsUrl = (message: string, pattern = /^https:\/\/[^\s]+$/) => z.string().trim().max(500).default("").refine((v) => !v || pattern.test(v), message).transform((v) => v || null);

export const gameInfoSchema = z.object({
  title: z.string().trim().min(2, "Oyun adını girin.").max(80),
  summary: text(200),
  description: text(6000),
  genre: text(40),
  engine: text(60),
  technologies: z.string().trim().max(300).default("").transform((v) => [...new Set(v.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 12).map((t) => t.slice(0, 40))),
  controls: text(1000),
  githubUrl: httpsUrl("https://github.com/ ile başlayan bir depo adresi girin.", /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/),
  videoUrl: httpsUrl("YouTube veya Vimeo bağlantısı girin.", /^https:\/\/(www\.)?(youtube\.com\/watch\?v=[\w-]{6,}|youtu\.be\/[\w-]{6,}|vimeo\.com\/\d+)[^\s]*$/),
  downloadUrl: httpsUrl("https:// ile başlayan bir indirme sayfası girin."),
  version: z.coerce.number().int().min(0).default(0),
});
export type GameInfoInput = z.infer<typeof gameInfoSchema>;

/** Üyelerin oyundaki görevleri: { kullanıcı kimliği: görev }. */
export const gameRolesSchema = z.object({ roles: z.record(z.uuid(), text(60)) });

export const versionNotesSchema = z.object({ notes: text(1000) });
export const linkVersionSchema = z.object({
  externalUrl: z.string().trim().max(500, "Bağlantı en fazla 500 karakter olabilir.").refine((v) => /^https:\/\/[^\s]+$/.test(v) && URL.canParse(v), "https:// ile başlayan bir oyun sayfası girin."),
  notes: text(1000),
});
export const finalVersionSchema = z.object({ versionId: z.uuid("Sürüm seçin.") });
export const overrideFinalSchema = z.object({ versionId: z.uuid("Sürüm seçin."), reason: z.string().trim().min(10, "Gerekçeyi en az 10 karakterle yazın.").max(500) });
export const publicationSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED", "HIDDEN", "PENDING"]),
    note: text(1000),
    version: z.coerce.number().int().min(1),
  })
  .refine((v) => v.status !== "REJECTED" || !!v.note, { path: ["note"], message: "Reddetme gerekçesini yazın." });
export const screenshotSchema = z.object({ caption: text(150) });

/** YouTube/Vimeo bağlantısını gömülebilir (çerezsiz) adrese çevirir; tanınmazsa null. */
export function embedVideoUrl(url: string | null) {
  if (!url) return null;
  const yt = /^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/.exec(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = /^https:\/\/vimeo\.com\/(\d+)/.exec(url);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}?dnt=1`;
  return null;
}
