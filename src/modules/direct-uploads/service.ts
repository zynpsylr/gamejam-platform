import "server-only";
import { randomUUID } from "node:crypto";
import { MAX_TRANSCRIPT_BYTES } from "@/config/application-fields";
import type { Actor } from "@/lib/authorization";
import { ConflictError, UnauthorizedError, ValidationError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { MAX_IMAGE_BYTES, MAX_MATERIAL_BYTES } from "@/lib/storage";
import { storage } from "@/lib/storage-backend";
import { isApplicationOpen, publicApplicationEvent } from "@/modules/applications/access";
import { GAME_LIMITS } from "@/modules/games/build";
import { assertCanUploadGame } from "@/modules/games/service";
import { UPLOAD_FIELD_PREFIX, uploadReferenceSchema, uploadTargetSchema, type UploadPurpose } from "./schemas";

const PREFIX = "incoming/";
const MAX_BYTES: Record<UploadPurpose, number> = { image: MAX_IMAGE_BYTES, material: MAX_MATERIAL_BYTES, game: GAME_LIMITS.archiveBytes, transcript: MAX_TRANSCRIPT_BYTES };
const KEY = /^incoming\/(image|material|game|transcript)\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * Tarayıcının dosyayı doğrudan depoya yazması için kısa ömürlü, tek anahtara ve en büyük boyuta bağlı izin.
 * Depo bunu desteklemiyorsa null döner; dosya her zamanki gibi formun içinde gönderilir.
 * Dosya burada yalnızca bekletilir: tür, içerik ve yetki denetimi form gönderilince ilgili serviste yeniden yapılır.
 */
export async function requestDirectUpload(actor: Actor | null, raw: unknown, clientIp?: string) {
  const target = uploadTargetSchema.parse(raw);
  const store = storage();
  if (!store.createUploadToken) return null;
  if (target.purpose === "transcript") {
    // Başvuru sahibinin hesabı yoktur; izin yalnızca başvuru açıkken ve adres başına sınırlı sayıda verilir.
    const event = await publicApplicationEvent(target.slug);
    if (!isApplicationOpen(event)) throw new ConflictError("Başvuru dönemi kapalı; dosya yüklenemez.");
    await consumeRateLimit("upload-transcript", clientIp ?? "bilinmeyen", { max: 20 });
  } else {
    if (!actor) throw new UnauthorizedError();
    if (target.purpose === "game") await assertCanUploadGame(actor, target.teamId);
    await consumeRateLimit("upload", actor.id, { max: 30 });
  }
  const key = PREFIX + target.purpose + "/" + randomUUID();
  return { key, token: await store.createUploadToken(key, MAX_BYTES[target.purpose]) };
}

/**
 * Doğrudan yüklenmiş dosyaları forma normal dosya alanı olarak geri koyar; sonraki kod iki yolu ayırt etmez.
 * Anahtar tahmin edilemez ve yalnızca yükleyene verilir; bekletilen kopya okunduktan sonra silinir (bir kez kullanılabilir).
 */
export async function receiveUploads(form: FormData, purpose: UploadPurpose): Promise<FormData> {
  const references = [...form.entries()].filter(([name]) => name.startsWith(UPLOAD_FIELD_PREFIX));
  if (!references.length) return form;
  const result = new FormData();
  for (const [name, value] of form.entries()) if (!name.startsWith(UPLOAD_FIELD_PREFIX)) result.append(name, value);
  if (references.length > 1) throw new ValidationError("Tek seferde bir dosya yüklenebilir.");
  const [name, value] = references[0];
  let reference;
  try { reference = uploadReferenceSchema.parse(JSON.parse(String(value))); } catch { throw new ValidationError("Yüklenen dosya okunamadı. Yeniden deneyin."); }
  if (KEY.exec(reference.key)?.[1] !== purpose) throw new ValidationError("Yüklenen dosya okunamadı. Yeniden deneyin.");
  const bytes = await storage().get(reference.key);
  if (!bytes) throw new ValidationError("Yüklenen dosya bulunamadı. Dosyayı yeniden seçip deneyin.");
  await storage().remove(reference.key).catch(() => console.error("[uploads] Bekleyen dosya silinemedi; günlük temizlikte silinecek."));
  result.set(name.slice(UPLOAD_FIELD_PREFIX.length), new File([new Uint8Array(bytes)], reference.name, { type: reference.type }));
  return result;
}

/** Yüklenip formu hiç gönderilmeyen dosyalar (24 saatten eski). */
export async function removeAbandonedUploads(now = new Date()) {
  const store = storage();
  if (!store.createUploadToken) return 0;
  const abandoned = (await store.list(PREFIX)).filter((o) => now.getTime() - o.modifiedAt.getTime() > 24 * 3_600_000);
  for (const { key } of abandoned) await store.remove(key);
  return abandoned.length;
}
