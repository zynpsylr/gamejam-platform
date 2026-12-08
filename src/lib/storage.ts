import "server-only";
import { mkdir, writeFile, readFile, unlink, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { env } from "@/lib/env";
import { ValidationError } from "@/lib/errors";
import { MAX_TRANSCRIPT_BYTES } from "@/config/application-fields";

export function validateTranscript(file: { name: string; type: string; size: number }, bytes: Uint8Array) {
  if (file.size === 0 || file.size > MAX_TRANSCRIPT_BYTES || bytes.length !== file.size) throw new ValidationError("Transkript boş olamaz ve en fazla 10 MB olabilir.");
  const content = Buffer.from(bytes).toString("latin1");
  if (file.type !== "application/pdf" || !/\.pdf$/i.test(file.name) || !/^%PDF-(?:1\.[0-7]|2\.0)/.test(content) || !/%%EOF\s*$/.test(content.slice(-1024)) || !/\d+\s+\d+\s+obj\b/.test(content) || !/\/Type\s*\/Catalog\b/.test(content)) throw new ValidationError("Transkript, içeriği geçerli bir PDF dosyası olmalı.");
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
export async function deleteExpiredTranscript(key: string) {
  await unlink(filePath(key)).catch(error => { if (error.code !== "ENOENT") throw error; });
}
export async function expiredTranscriptCandidates(before: Date) {
  const directory = path.resolve(env().STORAGE_DIR);
  const entries = await readdir(directory).catch(error => { if (error.code === "ENOENT") return []; throw error; });
  const candidates: string[] = [];
  for (const key of entries) {
    if (!/^[0-9a-f-]{36}\.pdf$/.test(key)) continue;
    const info = await stat(filePath(key)).catch(error => { if (error.code === "ENOENT") return null; throw error; });
    if (info?.isFile() && info.mtime < before) candidates.push(key);
  }
  return candidates;
}
/** Only an uncommitted file created by this request may be discarded on transaction failure. */
export async function discardStagedTranscript(key: string) { await unlink(filePath(key)).catch(error => { if (error.code !== "ENOENT") console.error("[storage] Staging cleanup failed"); }); }
