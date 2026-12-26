import { z } from "zod";

/** Vercel'in istek sınırı 4,5 MB'tır; bundan büyük dosyalar, depo destekliyorsa tarayıcıdan doğrudan depoya gider. */
export const DIRECT_UPLOAD_THRESHOLD = 4_000_000;

export const uploadTargetSchema = z.discriminatedUnion("purpose", [
  z.object({ purpose: z.literal("image") }),
  z.object({ purpose: z.literal("material") }),
  z.object({ purpose: z.literal("game"), teamId: z.uuid() }),
  z.object({ purpose: z.literal("transcript"), slug: z.string().min(1).max(200) }),
]);
export type UploadTarget = z.infer<typeof uploadTargetSchema>;
export type UploadPurpose = UploadTarget["purpose"];

/** Doğrudan yüklenen dosya, formda kendi alanı yerine `upload:<alan>` altında bu bilgiyle gönderilir. */
export const UPLOAD_FIELD_PREFIX = "upload:";
export const uploadReferenceSchema = z.object({ key: z.string().max(100), name: z.string().max(300), type: z.string().max(150) });
export type UploadReference = z.infer<typeof uploadReferenceSchema>;
