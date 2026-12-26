import "server-only";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/authorization";
import { AppError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { env } from "@/lib/env";
import { consumeActionLimit } from "@/lib/rate-limit";
import { drainEmailQueue } from "@/modules/notifications/service";
import { UPLOAD_FIELD_PREFIX } from "@/modules/direct-uploads/schemas";

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/**
 * Server action gövdesini sarar: bilinen uygulama hatalarını kullanıcı mesajına çevirir,
 * beklenmeyen hataları loglar ve genel bir mesaj döner (stack trace / DB hatası sızdırılmaz).
 * Oturum açmış kullanıcının tüm yazma işlemleri burada ortak hız sınırından geçer.
 */
export async function runAction<T>(fn: () => Promise<T>, successMessage?: string): Promise<ActionResult<T>> {
  try {
    const actor = await getCurrentActor();
    if (actor) await consumeActionLimit(actor.id);
    const data = await fn();
    // Sürekli e-posta işçisi olmayan ortamda (Vercel) kuyruk, yanıt gönderildikten sonra boşaltılır.
    if (env().CRON_SECRET) after(() => drainEmailQueue().catch(() => console.error("[mail] Kuyruk işlenemedi; zamanlanmış çağrıda yeniden denenecek.")));
    return { ok: true, data, message: successMessage };
  } catch (error) {
    if (isNextControlFlow(error)) throw error;
    if (error instanceof z.ZodError) {
      return { ok: false, error: "Girilen bilgileri kontrol edin.", fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]> };
    }
    if (error instanceof AppError) {
      return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
    }
    if (isUniqueViolation(error)) {
      return { ok: false, error: "Bu kayıt zaten mevcut." };
    }
    console.error("[action] Beklenmeyen hata", error);
    return { ok: false, error: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin." };
  }
}

/** İsteğe bağlı dosya alanı; alan yoksa veya boşsa null (seçim yapılmayan alan 0 baytlık dosya olarak gelir). */
export function formFile(form: FormData, name: string): File | null {
  const value = form.get(name);
  return value instanceof File && value.size > 0 ? value : null;
}

/** Formda görsel var mı (alanın kendisi veya doğrudan yüklenmiş dosyanın bilgisi)? */
export const hasImage = (form: FormData) => form.has("image") || form.has(UPLOAD_FIELD_PREFIX + "image");

/** ImageUpload alanı: "image" yoksa görsel kaldırılıyordur (null); varsa dosya döner, boş dosyayı storeImage reddeder. */
export function imageOrRemoval(form: FormData): File | null {
  if (!form.has("image")) return null;
  const value = form.get("image");
  if (!(value instanceof File)) throw new ValidationError("Bir görsel dosyası seçin.");
  return value;
}

/** redirect()/notFound() Next.js tarafından hata fırlatılarak uygulanır; bunlar yutulmamalı. */
function isNextControlFlow(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"));
}
