import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
export const VIDEO_URL = /^https:\/\/(www\.)?(youtube\.com\/watch\?v=[\w-]{6,}|youtu\.be\/[\w-]{6,}|vimeo\.com\/\d+)[^\s]*$/;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
/** Genel galeri filtresi (URL parametreleri); geçersiz değerler yok sayılır. Tarihler Türkiye gününe göredir. */
export const galleryFilterSchema = z.object({
  event: z.string().regex(/^[a-z0-9-]{1,120}$/).optional().catch(undefined),
  album: z.uuid().optional().catch(undefined),
  from: day,
  to: day,
  page: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
});
export type GalleryFilter = z.infer<typeof galleryFilterSchema>;

export const albumSchema = z.object({
  title: z.string().trim().min(2, "Albüm adını girin.").max(100),
  description: text(500),
  visibility: z.enum(["PUBLIC", "MEMBERS"]),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isArchived: z.boolean().default(false),
});
export const mediaUploadSchema = z.object({
  albumId: z.uuid().or(z.literal("")).default("").transform((v) => v || null),
  caption: text(300),
  visibility: z.enum(["PUBLIC", "MEMBERS"]),
  videoUrl: z.string().trim().max(500).default("").refine((v) => !v || VIDEO_URL.test(v), "YouTube veya Vimeo bağlantısı girin.").transform((v) => v || null),
  showOnWall: z.boolean().default(true),
});
export const moderationSchema = z.object({ status: z.enum(["APPROVED", "HIDDEN"]), showOnWall: z.boolean() });
export const commentSchema = z.object({ body: z.string().trim().min(2, "Yorum yazın.").max(1000) });
export const reportSchema = z.object({ reason: z.string().trim().min(5, "Bildirim nedenini yazın.").max(500), commentId: z.uuid().or(z.literal("")).default("").transform((v) => v || null) });
export const resolveSchema = z.object({ action: z.enum(["HIDE", "DISMISS"]), resolution: text(500) });
