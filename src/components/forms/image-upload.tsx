"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { UploadError, withDirectUpload } from "@/lib/direct-upload";
import { Button } from "@/components/ui/button";
import { IMAGE_ACCEPT } from "@/config/uploads";

type Result = { ok: true; message?: string; data: { url: string | null } } | { ok: false; error: string };
const MAX_BYTES = 5 * 1024 * 1024;

/** Görsel seçilince hemen yüklenir. `action` dosyayı saklar ve yeni adresi döner; dosyasız çağrı görseli kaldırır. */
export function ImageUpload({ id, label, hint, value, disabled, action, onChange }: {
  id: string;
  label: string;
  hint?: string;
  value: string | null;
  disabled?: boolean;
  action: (form: FormData) => Promise<Result>;
  onChange?: (url: string | null) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function send(file: File | null) {
    if (file && file.size > MAX_BYTES) return setResult({ ok: false, error: "Görsel en fazla 5 MB olabilir." });
    setBusy(true);
    setResult(null);
    const form = new FormData();
    if (file) form.set("image", file);
    try {
      const response = await action(await withDirectUpload(form, { purpose: "image" }));
      setResult(response);
      if (response.ok) {
        onChange?.(response.data.url);
        router.refresh();
      }
    } catch (error) {
      setResult({ ok: false, error: error instanceof UploadError ? error.message : "Görsel yüklenemedi. Bağlantını kontrol edip yeniden dene." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="grid gap-2">
      <p id={`${id}-label`} className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası veya harici adres
            <img src={value} alt={`${label} önizlemesi`} className="size-full object-contain" />
          ) : (
            <ImageUp aria-hidden className="size-6" />
          )}
        </span>
        <input ref={input} id={id} type="file" accept={IMAGE_ACCEPT} aria-labelledby={`${id}-label`} className="sr-only" tabIndex={-1} disabled={disabled || busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void send(file); }} />
        <Button type="button" variant="outline" disabled={disabled || busy} aria-describedby={`${id}-label`} onClick={() => input.current?.click()}>
          <ImageUp aria-hidden /> {busy ? "Yükleniyor…" : value ? "Değiştir" : "Görsel yükle"}
        </Button>
        {value ? <Button type="button" variant="ghost" disabled={disabled || busy} aria-describedby={`${id}-label`} onClick={() => void send(null)}><Trash2 aria-hidden /> Kaldır</Button> : null}
      </div>
      <p className="text-xs text-muted-foreground">{hint ? hint + " " : ""}PNG, JPEG veya WebP; en fazla 5 MB.</p>
      {result ? <Alert tone={result.ok ? "success" : "danger"}>{result.ok ? result.message : result.error}</Alert> : null}
    </div>
  );
}
