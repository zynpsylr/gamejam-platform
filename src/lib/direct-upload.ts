import { DIRECT_UPLOAD_THRESHOLD, UPLOAD_FIELD_PREFIX, type UploadReference, type UploadTarget } from "@/modules/direct-uploads/schemas";

/** Mesajı kullanıcıya gösterilebilen yükleme hatası. */
export class UploadError extends Error {}

/**
 * Formdaki büyük dosyayı, depo destekliyorsa tarayıcıdan doğrudan depoya yükler ve forma yalnızca bilgisini koyar.
 * Küçük dosyalarda veya desteklenmeyen depoda form değişmeden döner.
 */
export async function withDirectUpload(form: FormData, target: UploadTarget, onProgress?: (percent: number) => void): Promise<FormData> {
  const entry = [...form.entries()].find((e): e is [string, File] => e[1] instanceof File && e[1].size > DIRECT_UPLOAD_THRESHOLD);
  if (!entry) return form;
  const [name, file] = entry;
  const response = await fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(target) });
  const permit = await response.json().catch(() => null) as { ok: true; data: { key: string; token: string } | null } | { ok: false; error: string } | null;
  if (!permit?.ok) throw new UploadError(permit?.error ?? "Dosya yüklenemedi. Biraz sonra yeniden deneyin.");
  if (!permit.data) return form;
  const { key, token } = permit.data;
  try {
    const { put } = await import("@vercel/blob/client");
    await put(key, file, { access: "private", token, contentType: "application/octet-stream", onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)) });
  } catch {
    throw new UploadError("Dosya yüklenemedi. Bağlantınızı ve dosya boyutunu kontrol edip yeniden deneyin.");
  }
  const result = new FormData();
  for (const [k, v] of form.entries()) if (k !== name) result.append(k, v);
  result.set(UPLOAD_FIELD_PREFIX + name, JSON.stringify({ key, name: file.name, type: file.type } satisfies UploadReference));
  return result;
}
