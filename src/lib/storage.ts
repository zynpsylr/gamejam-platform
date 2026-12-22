import "server-only";
import { mkdir, writeFile, readFile, unlink, rm, lstat } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { env } from "@/lib/env";
import { ValidationError } from "@/lib/errors";
import { MAX_TRANSCRIPT_BYTES } from "@/config/application-fields";

export function validateTranscript(file: { name: string; type: string; size: number }, bytes: Uint8Array) {
  if (file.size === 0 || file.size > MAX_TRANSCRIPT_BYTES || bytes.length !== file.size) throw new ValidationError("Transkript boş olamaz ve en fazla 10 MB olabilir.");
  if (file.type !== "application/pdf" || !/\.pdf$/i.test(file.name) || Buffer.from(bytes.subarray(0, 5)).toString("ascii") !== "%PDF-") throw new ValidationError("Transkript, içeriği geçerli bir PDF dosyası olmalı.");
  // Reject executable PDF actions and attachments; documents are only ever served as downloads.
  if (/\/(?:JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/.test(Buffer.from(bytes).toString("latin1"))) throw new ValidationError("Transkript etkin içerik veya ek dosya içermemeli.");
}
function filePath(key: string) {
  if (!/^[0-9a-f-]{36}\.pdf$/.test(key)) throw new ValidationError("Geçersiz dosya anahtarı.");
  return path.join(path.resolve(env().STORAGE_DIR), key);
}
export async function stageTranscript(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  validateTranscript(file, bytes);
  const storageKey = randomUUID() + ".pdf";
  await mkdir(path.resolve(env().STORAGE_DIR), { recursive: true });
  await writeFile(filePath(storageKey), bytes, { flag: "wx", mode: 0o600 });
  return { storageKey, originalName: path.basename(file.name).replace(/[\r\n\x00-\x1f]/g, "").slice(0, 150), mimeType: "application/pdf", size: bytes.length, checksum: createHash("sha256").update(bytes).digest("hex") };
}
export const readPrivateFile = (key: string) => readFile(filePath(key));
/** Only an uncommitted file created by this request may be discarded on transaction failure. */
export async function discardStagedTranscript(key: string) { await unlink(filePath(key)).catch(error => { if (error.code !== "ENOENT") console.error("[storage] Staging cleanup failed"); }); }

// ── Oyun derlemeleri ve görselleri ─────────────────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function gameDir(versionId: string) {
  if (!UUID.test(versionId)) throw new ValidationError("Geçersiz sürüm.");
  return path.join(path.resolve(env().STORAGE_DIR), "games", versionId);
}

/** Doğrulanmış derleme dosyalarını sürüm klasörüne yazar. Klasör zaten varsa hata verir (sürümler değişmez). */
export async function writeGameBuild(versionId: string, files: { path: string; data: Uint8Array }[]) {
  const root = gameDir(versionId);
  await mkdir(path.dirname(root), { recursive: true });
  await mkdir(root, { recursive: false, mode: 0o700 });
  for (const file of files) {
    const target = path.resolve(root, file.path);
    if (!target.startsWith(root + path.sep)) throw new ValidationError("Geçersiz dosya yolu.");
    await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, file.data, { flag: "wx", mode: 0o600 });
  }
}

/** Derleme içinden dosya okur; yol, sürüm klasörünün dışına çıkamaz. Bulunamazsa null. */
export async function readGameFile(versionId: string, relative: string): Promise<Buffer | null> {
  const root = gameDir(versionId);
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep)) return null;
  try {
    const info = await lstat(target);
    if (!info.isFile()) return null;
    return await readFile(target);
  } catch {
    return null;
  }
}

export async function discardGameBuild(versionId: string) {
  await rm(gameDir(versionId), { recursive: true, force: true }).catch(() => console.error("[storage] Game build cleanup failed"));
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
function imagePath(key: string) {
  if (!/^[0-9a-f-]{36}\.webp$/.test(key)) throw new ValidationError("Geçersiz görsel anahtarı.");
  return path.join(path.resolve(env().STORAGE_DIR), "images", key);
}

/**
 * Görseli doğrular ve sunucuda WebP olarak yeniden kodlar: EXIF/konum gibi meta veriler ve görsele gömülü içerik atılır.
 * Yalnızca PNG/JPEG/WebP, en fazla 5 MB ve 40 megapiksel.
 */
export async function storeImage(file: File, maxWidth = 1920) {
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) throw new ValidationError("Görsel boş olamaz ve en fazla 5 MB olabilir.");
  if (!IMAGE_TYPES.has(file.type)) throw new ValidationError("Görsel PNG, JPEG veya WebP olmalı.");
  const { default: sharp } = await import("sharp");
  let output: Buffer;
  try {
    output = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000, animated: false, failOn: "error" })
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new ValidationError("Görsel okunamadı. Geçerli bir PNG, JPEG veya WebP dosyası yükleyin.");
  }
  const key = randomUUID() + ".webp";
  await mkdir(path.dirname(imagePath(key)), { recursive: true });
  await writeFile(imagePath(key), output, { flag: "wx", mode: 0o600 });
  return key;
}
export const readImage = (key: string) => readFile(imagePath(key));
export async function discardImage(key: string) { await unlink(imagePath(key)).catch(() => undefined); }
