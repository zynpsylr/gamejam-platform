import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { EmailTemplateForm } from "@/components/forms/announcement-forms";
import { requireActor } from "@/lib/authorization";
import { systemAdminOr404 } from "@/lib/route";
import { getEmailTemplates } from "@/modules/announcements/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "E-posta şablonları" };

export default async function EmailTemplatesPage() {
  const actor = await requireActor();
  systemAdminOr404(actor);
  const templates = await getEmailTemplates(actor);
  return (
    <>
      <PageHeader title="E-posta şablonları" description="Otomatik e-postaların konu ve metinleri. Tek kullanımlık bağlantı içeren güvenlik e-postaları (şifre sıfırlama, doğrulama) şablonla değiştirilemez." />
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
