import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { NotFoundError } from "@/lib/errors";
import { type Actor, isSystemAdmin } from "@/lib/authorization";

/** Rota parametresindeki kimlik UUID değilse 404. */
export function uuidParamOr404(value: string): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) notFound();
  return parsed.data;
}

/** NotFoundError (yetkisiz erişim dahil) sayfada 404'e çevrilir. */
export async function or404<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}

/** Sistem yöneticisine özel sayfalarda yetkisiz kullanıcıya 404 (sayfanın varlığı sızdırılmaz). */
export function systemAdminOr404(actor: Actor): void {
  if (!isSystemAdmin(actor)) notFound();
}
