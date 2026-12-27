import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { EmailTemplateForm, RetryFailedEmailsButton } from "@/components/forms/announcement-forms";
import { requireActor } from "@/lib/authorization";
import { systemAdminOr404 } from "@/lib/route";
import { getEmailQueueStatus, getEmailTemplates } from "@/modules/announcements/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "E-posta şablonları" };

export default async function EmailTemplatesPage() {
  const actor = await requireActor();
  systemAdminOr404(actor);
  const [templates, queue] = await Promise.all([getEmailTemplates(actor), getEmailQueueStatus(actor)]);
  const statusLabels = { PENDING: "Kuyrukta", PROCESSING: "Gönderiliyor", SENT: "Gönderildi", DEVELOPMENT_LOGGED: "Gönderilmedi (SMTP yok veya örnek adres)", FAILED: "Başarısız" } as const;
  return (
    <>
      <PageHeader title="E-posta şablonları" description="Otomatik e-postaların konu ve metinleri. Tek kullanımlık bağlantı içeren güvenlik e-postaları (şifre sıfırlama, doğrulama) şablonla değiştirilemez." />
      <section aria-labelledby="kuyruk" className="mb-8 border bg-card p-5">
        <h2 id="kuyruk" className="font-semibold">Gönderim kuyruğu</h2>
        <p className="mt-1 text-sm text-muted-foreground">E-postalar kalıcı kuyruktan arka plan işçisiyle (npm run mail:worker) gönderilir; hata olursa artan aralıklarla 5 kez denenir.</p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">{Object.entries(statusLabels).map(([k, l]) => <div key={k}><dt className="inline text-muted-foreground">{l}: </dt><dd className="inline tabular-nums">{queue.counts[k as keyof typeof statusLabels] ?? 0}</dd></div>)}</dl>
        {queue.failed.length ? <ul className="mt-3 grid gap-1 text-sm">{queue.failed.map((f) => <li key={f.id}>{formatDateTime(f.createdAt)} · {f.to} · {f.subject} · {f.attempts} deneme</li>)}</ul> : null}
        <div className="mt-3"><RetryFailedEmailsButton count={queue.counts.FAILED ?? 0} /></div>
      </section>
      <ul className="grid gap-6">
        {templates.map((t) => (
          <li key={t.key}>
            <EmailTemplateForm template={t} />
            {t.customized ? <p className="mt-1 text-xs text-muted-foreground">Özelleştirildi · {t.updatedBy ?? "—"} · {formatDateTime(t.updatedAt)}</p> : null}
          </li>
        ))}
      </ul>
    </>
  );
}
