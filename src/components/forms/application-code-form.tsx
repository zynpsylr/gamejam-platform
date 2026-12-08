"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { confirmApplicationCodeAction, resendApplicationCodeAction } from "@/modules/applications/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";

export function ApplicationCodeForm({ slug, email, lastSentAt, locked, closed }: { slug: string; email: string; lastSentAt: string; locked: boolean; closed: boolean }) {
  const [remaining, setRemaining] = useState(60);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, Math.ceil((new Date(lastSentAt).getTime() + 60_000 - Date.now()) / 1000)));
    tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer);
  }, [lastSentAt]);
  return <div className="grid gap-5">
    <h2 className="font-display text-3xl">E-postanı doğrula</h2>
    <p className="text-sm leading-relaxed">Bilgilerin geçici olarak kaydedildi. <strong>{email}</strong> adresine gönderilen 6 haneli kodu girerek başvurunu tamamla. Kod 10 dakika geçerlidir.</p>
    <p className="text-xs text-muted-foreground">E-posta doğrulanana kadar başvurun değerlendirmeye alınmaz. Tamamlanmayan kayıt 24 saat sonra kaldırılır.</p>
    {locked || closed ? <Alert tone="warning">{closed ? "Başvuru dönemi sona erdi. Doğrulama tamamlanamaz." : "Doğrulama deneme sınırına ulaştın. Geçici kayıt sona erdiğinde yeniden başvurabilirsin."}</Alert> : null}
    {notice ? <Alert tone={notice.ok ? "info" : "danger"}>{notice.text}</Alert> : null}
    <form className="grid gap-5" onSubmit={async e => {
      e.preventDefault(); const code = String(new FormData(e.currentTarget).get("code")); setBusy(true); setNotice(null);
      try { const result = await confirmApplicationCodeAction(slug, code); if (result.ok) router.refresh(); else { setNotice({ ok: false, text: result.error }); router.refresh(); } }
      catch { setNotice({ ok: false, text: "Doğrulama tamamlanamadı. Tekrar dene." }); } finally { setBusy(false); }
    }}>
      <FormField id="verification-code" label="Doğrulama kodu"><Input id="verification-code" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required disabled={busy || locked || closed} className="max-w-xs text-xl tracking-[.35em]" /></FormField>
      <Button type="submit" variant="pixel" disabled={busy || locked || closed}>{busy ? "Doğrulanıyor…" : "Başvuruyu tamamla"}</Button>
    </form>
    <Button type="button" variant="outline" disabled={busy || remaining > 0 || locked || closed} onClick={async () => {
      setBusy(true); setNotice(null);
      try { const result = await resendApplicationCodeAction(slug); setNotice(result.ok ? { ok: true, text: "Yeni doğrulama kodu gönderimi istendi. Gelen kutunu ve istenmeyen postaları kontrol et." } : { ok: false, text: result.error }); if (result.ok) router.refresh(); }
      catch { setNotice({ ok: false, text: "Kod yeniden istenemedi. Tekrar dene." }); } finally { setBusy(false); }
    }}>{remaining > 0 ? `Yeniden kod iste (${remaining} sn)` : "Yeniden kod iste"}</Button>
  </div>;
}
