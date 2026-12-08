import "server-only";
import { z } from "zod";
import { AppError, isUniqueViolation } from "@/lib/errors";

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/**
 * Server action gövdesini sarar: bilinen uygulama hatalarını kullanıcı mesajına çevirir,
 * beklenmeyen hataları loglar ve genel bir mesaj döner (stack trace / DB hatası sızdırılmaz).
 */
export async function runAction<T>(fn: () => Promise<T>, successMessage?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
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

/** redirect()/notFound() Next.js tarafından hata fırlatılarak uygulanır; bunlar yutulmamalı. */
function isNextControlFlow(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"));
}
