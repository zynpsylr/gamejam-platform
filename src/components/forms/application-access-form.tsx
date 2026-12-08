"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { requestApplicationAccessAction, verifyApplicationAccessAction } from "@/modules/applications/actions";

export function ApplicationAccessForm({ slug, domains, developmentMail }: { slug: string; domains: string[]; developmentMail: boolean }) {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return <form className="grid gap-5" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setNotice(null);
    try {
      const email = String(new FormData(e.currentTarget).get("email"));
      const result = await requestApplicationAccessAction(slug, email);
      setNotice(result.ok ? { ok: true, text: "Bu adres için başvuru veya takip işlemi yapılabiliyorsa güvenli bağlantı e-posta kuyruğuna alınır. Gelen kutunu kontrol et; yeni bağlantı için en az bir dakika bekle." } : { ok: false, text: result.error });
    } catch { setNotice({ ok: false, text: "İstek tamamlanamadı. Tekrar deneyin." }); } finally { setBusy(false); }
  }}>
    <FormField id="application-email" label="Üniversite e-postan" hint={"İzin verilen alan: " + domains.map(d => "@" + d).join(", ")}>
      <Input id="application-email" type="email" name="email" autoComplete="email" required maxLength={254} placeholder={"ogrencinumaran@" + (domains[0] ?? "baun.edu.tr")} />
    </FormField>
    {developmentMail ? <Alert tone="warning">Yerel geliştirme ortamında e-posta gönderimi kapalı. Bağlantı, e-posta işçisinin geliştirici günlüğüne yazılır; gerçek e-posta gönderilmez.</Alert> : null}
    {notice ? <Alert tone={notice.ok ? "info" : "danger"}>{notice.text}</Alert> : null}
    <Button type="submit" variant="pixel" size="lg" disabled={busy}><Mail aria-hidden />{busy ? "İstek alınıyor…" : "Doğrulama bağlantısı iste"}<ArrowRight aria-hidden /></Button>
    <p className="text-xs leading-relaxed text-muted-foreground">Başvurun varsa aynı bağlantı üzerinden bilgilerini ve sonucunu takip edebilirsin. Üniversite e-posta şifren bu platformda istenmez.</p>
  </form>;
}
export function ApplicationVerifyForm({ slug, token }: { slug: string; token: string }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const router = useRouter();
  return <form className="grid gap-5" onSubmit={async e => { e.preventDefault(); setBusy(true); setError(""); try { const result = await verifyApplicationAccessAction(slug, token); if (!result.ok) setError(result.error); else router.refresh(); } catch { setError("Bağlantı doğrulanamadı. Yeni bir bağlantı isteyin."); } finally { setBusy(false); } }}>
    <p>E-postana gelen tek kullanımlık bağlantıyı doğrulayarak başvuru alanına güvenli şekilde geçebilirsin.</p>
    {error ? <Alert tone="danger">{error}</Alert> : null}
    <Button type="submit" variant="pixel" disabled={busy}>{busy ? "Doğrulanıyor…" : "E-postamı doğrula"}</Button>
  </form>;
}
