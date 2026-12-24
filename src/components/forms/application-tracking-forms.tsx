"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { openTrackingLinkAction, requestTrackingLinkAction } from "@/modules/applications/actions";

/** Daha önce başvurmuş kişi için: takip bağlantısını e-postasına yeniden gönderir. Yeni başvuru bunu gerektirmez. */
export function TrackingLinkForm({ slug, domains, developmentMail }: { slug: string; domains: string[]; developmentMail: boolean }) {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return <form className="grid gap-5" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setNotice(null);
    try {
      const result = await requestTrackingLinkAction(slug, String(new FormData(e.currentTarget).get("trackingEmail")));
      setNotice(result.ok ? { ok: true, text: "Bu adresle bir başvuru varsa takip bağlantısı e-postana gönderilir. Gelen kutunu kontrol et." } : { ok: false, text: result.error });
    } catch { setNotice({ ok: false, text: "İstek tamamlanamadı. Tekrar dene." }); } finally { setBusy(false); }
  }}>
    <FormField id="trackingEmail" label="Başvururken yazdığın e-posta">
      <Input id="trackingEmail" name="trackingEmail" type="email" autoComplete="email" required maxLength={254} placeholder={"ogrencinumaran@" + (domains[0] ?? "baun.edu.tr")} />
    </FormField>
    {developmentMail ? <Alert tone="warning">Yerel geliştirme ortamında e-posta gönderimi kapalı. Bağlantı, e-posta işçisinin geliştirici günlüğüne yazılır.</Alert> : null}
    {notice ? <Alert tone={notice.ok ? "info" : "danger"}>{notice.text}</Alert> : null}
    <Button type="submit" variant="outline" className="justify-self-start" disabled={busy}><Mail aria-hidden />{busy ? "Gönderiliyor…" : "Takip bağlantımı gönder"}</Button>
  </form>;
}

/** E-postadaki bağlantı açılınca başvuruyu kendiliğinden açar; betik çalışmazsa ya da hata olursa düğme kalır. */
export function OpenTrackingLink({ slug, token }: { slug: string; token: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const open = useCallback(async () => {
    setBusy(true); setError("");
    try { const result = await openTrackingLinkAction(slug, token); if (result && !result.ok) setError(result.error); }
    catch { setError("Bağlantı açılamadı. Tekrar dene."); } finally { setBusy(false); }
  }, [slug, token]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void Promise.resolve().then(open);
  }, [open]);
  return <div className="grid justify-items-start gap-5">
    {error ? <Alert tone="danger">{error}</Alert> : <p>Başvurun açılıyor…</p>}
    <Button type="button" variant="pixel" disabled={busy} onClick={open}>Başvurumu aç <ArrowRight aria-hidden /></Button>
  </div>;
}
