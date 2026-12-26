import "server-only";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { storage } from "@/lib/storage-backend";
import { assertCleanFile } from "@/lib/virus-scan";
import { MAX_TRANSCRIPT_BYTES } from "@/config/application-fields";

export function validateTranscript(file: { name: string; type: string; size: number }, bytes: Uint8Array) {
  if (file.size === 0 || file.size > MAX_TRANSCRIPT_BYTES || bytes.length !== file.size) throw new ValidationError("Transkript boş olamaz ve en fazla 10 MB olabilir.");
  if (file.type !== "application/pdf" || !/\.pdf$/i.test(file.name) || Buffer.from(bytes.subarray(0, 5)).toString("ascii") !== "%PDF-") throw new ValidationError("Transkript, içeriği geçerli bir PDF dosyası olmalı.");
  // Reject executable PDF actions and attachments; documents are only ever served as downloads.
  if (/\/(?:JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/.test(Buffer.from(bytes).toString("latin1"))) throw new ValidationError("Transkript etkin içerik veya ek dosya içermemeli.");
}
function transcriptKey(key: string) {
  if (!/^[0-9a-f-]{36}\.pdf$/.test(key)) throw new ValidationError("Geçersiz dosya anahtarı.");
  return key;
}
async function readRequired(key: string): Promise<Buffer> {
  const bytes = await storage().get(key);
  if (!bytes) throw new NotFoundError("Dosya bulunamadı.");
  return bytes;
}
/** Gösterim ve indirme adı: yol ve kontrol karakterleri atılır. */
const cleanName = (name: string) => path.basename(name).replace(/[\r\n\x00-\x1f"\\]/g, "").slice(-150);
export async function stageTranscript(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  validateTranscript(file, bytes);
  await assertCleanFile(bytes);
  const storageKey = randomUUID() + ".pdf";
  await storage().put(transcriptKey(storageKey), bytes);
  return { storageKey, originalName: cleanName(file.name), mimeType: "application/pdf", size: bytes.length, checksum: createHash("sha256").update(bytes).digest("hex") };
}
export const readPrivateFile = (key: string) => readRequired(transcriptKey(key));
/** Only an uncommitted file created by this request may be discarded on transaction failure. */
export async function discardStagedTranscript(key: string) { await storage().remove(transcriptKey(key)).catch(() => console.error("[storage] Staging cleanup failed")); }

// ── Oyun derlemeleri ve görselleri ─────────────────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function gameDir(versionId: string) {
  if (!UUID.test(versionId)) throw new ValidationError("Geçersiz sürüm.");
  return "games/" + versionId;
}
/** Sürüm klasörü içindeki anahtar; yol klasörün dışına çıkıyorsa null. */
function gameFileKey(versionId: string, relative: string) {
  const root = gameDir(versionId);
  const key = path.posix.normalize(root + "/" + relative);
  return key.startsWith(root + "/") ? key : null;
}

/** Doğrulanmış derleme dosyalarını sürüm klasörüne yazar. Sürüm kimliği her yüklemede yenidir (sürümler değişmez). */
export async function writeGameBuild(versionId: string, files: { path: string; data: Uint8Array }[]) {
  const entries = files.map((file) => {
    const key = gameFileKey(versionId, file.path);
    if (!key) throw new ValidationError("Geçersiz dosya yolu.");
    return { key, data: file.data };
  });
  for (const { key, data } of entries) await storage().put(key, data);
}

/** Derleme içinden dosya okur; yol, sürüm klasörünün dışına çıkamaz. Bulunamazsa null. */
export async function readGameFile(versionId: string, relative: string): Promise<Buffer | null> {
  const key = gameFileKey(versionId, relative);
  return key ? storage().get(key) : null;
}

export async function discardGameBuild(versionId: string) {
  await storage().removePrefix(gameDir(versionId)).catch(() => console.error("[storage] Game build cleanup failed"));
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
function imageKey(key: string) {
  if (!/^[0-9a-f-]{36}\.webp$/.test(key)) throw new ValidationError("Geçersiz görsel anahtarı.");
  return "images/" + key;
}

/**
 * Görseli doğrular ve sunucuda WebP olarak yeniden kodlar: EXIF/konum gibi meta veriler ve görsele gömülü içerik atılır.
 * Yalnızca PNG/JPEG/WebP, en fazla 5 MB ve 40 megapiksel.
 */
export async function storeSizedImage(file: File, maxWidth = 1920) {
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
  await storage().put(imageKey(key), output);
  return { key, size: output.length };
}
export const storeImage = async (file: File, maxWidth?: number) => (await storeSizedImage(file, maxWidth)).key;
export const readImage = (key: string) => readRequired(imageKey(key));
export async function discardImage(key: string) { await storage().remove(imageKey(key)).catch(() => console.error("[storage] Image cleanup failed")); }

// ── Eğitim materyalleri ────────────────────────────────────────────────────
export const MAX_MATERIAL_BYTES = 10 * 1024 * 1024;
/** İzinli uzantılar ve indirirken kullanılan içerik türü. Tarayıcının bildirdiği türe güvenilmez. */
const MATERIAL_TYPES: Record<string, { mimeType: string; magic: number[] }> = {
  pdf: { mimeType: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  pptx: { mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", magic: [0x50, 0x4b, 3, 4] },
  docx: { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: [0x50, 0x4b, 3, 4] },
  xlsx: { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: [0x50, 0x4b, 3, 4] },
  zip: { mimeType: "application/zip", magic: [0x50, 0x4b, 3, 4] },
  png: { mimeType: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mimeType: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mimeType: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
};
const BLOCKED_IN_ARCHIVE = /(\.(exe|msi|dll|scr|com|bat|cmd|ps1|vbs|vbe|jse|wsf|hta|lnk|jar|apk|dmg|pkg|deb|rpm|docm|xlsm|pptm)|(^|\/)vbaProject\.bin)$/i;

/** Uzantı, boyut ve gerçek içeriği doğrular; arşivlerde (Office dosyaları dahil) makro ve çalıştırılabilir dosya aranır. */
export function validateMaterial(name: string, bytes: Uint8Array): { extension: string; mimeType: string } {
  if (!bytes.length || bytes.length > MAX_MATERIAL_BYTES) throw new ValidationError("Dosya boş olamaz ve en fazla 10 MB olabilir.", { file: ["En fazla 10 MB."] });
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";
  const type = Object.hasOwn(MATERIAL_TYPES, extension) ? MATERIAL_TYPES[extension] : undefined;
  if (!type) throw new ValidationError("Bu dosya türü yüklenemez. PDF, PPTX, DOCX, XLSX, ZIP, PNG veya JPEG seçin.", { file: ["Desteklenmeyen dosya türü."] });
  if (!type.magic.every((byte, i) => bytes[i] === byte)) throw new ValidationError("Dosyanın içeriği uzantısıyla uyuşmuyor.", { file: ["İçerik uzantıyla uyuşmuyor."] });
  if (type.magic[0] === 0x50) {
    const names: string[] = [];
    try {
      // Yalnızca dosya adları okunur; hiçbir şey açılmaz (zip bombası riski yok).
      unzipSync(bytes, { filter: (entry) => { names.push(entry.name); return false; } });
    } catch {
      throw new ValidationError("Arşiv okunamadı; dosya bozuk olabilir.");
    }
    if (names.some((entry) => BLOCKED_IN_ARCHIVE.test(entry))) throw new ValidationError("Dosya makro veya çalıştırılabilir dosya içeriyor; yüklenemez.");
  }
  return { extension, mimeType: type.mimeType };
}
function materialKey(key: string) {
  if (!/^[0-9a-f-]{36}\.[a-z]{3,4}$/.test(key)) throw new ValidationError("Geçersiz dosya anahtarı.");
  return "materials/" + key;
}
export async function storeMaterial(file: File) {
  if (file.size > MAX_MATERIAL_BYTES) throw new ValidationError("Dosya en fazla 10 MB olabilir.", { file: ["En fazla 10 MB."] });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { extension, mimeType } = validateMaterial(file.name, bytes);
  await assertCleanFile(bytes);
  const storageKey = randomUUID() + "." + extension;
  await storage().put(materialKey(storageKey), bytes);
  return { storageKey, originalName: cleanName(file.name), mimeType, size: bytes.length };
}
export const readMaterial = (key: string) => readRequired(materialKey(key));
export async function discardMaterial(key: string) { await storage().remove(materialKey(key)).catch(() => console.error("[storage] Material cleanup failed")); }
