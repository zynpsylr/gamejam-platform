import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { DefaultTemplatesButton, IssueButton, RevokeForm, TemplateForm } from "@/components/forms/certificate-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getCertificatesAdmin } from "@/modules/certificates/queries";
import { KIND_LABELS } from "@/modules/certificates/schemas";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Sertifikalar" };

export default async function CertificatesAdminPage({ params }: PageProps<"/admin/events/[id]/certificates">) {
  const id = uuidParamOr404((await params).id);
  const { event, templates, certificates } = await or404(getCertificatesAdmin(await requireActor(), id));
  const archived = event.publishStatus === "ARCHIVED";
  return (
    <>
      <PageHeader title="Sertifikalar" description={event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />
      <section aria-labelledby="sablonlar" className="mb-10">
        <h2 id="sablonlar" className="mb-3 text-lg font-semibold">Şablonlar</h2>
        {!templates.length && !archived ? <div className="mb-4"><DefaultTemplatesButton eventId={id} /></div> : null}
        <div className="grid gap-4">
          {templates.map((t) => (
            <div key={t.id} className="grid gap-2">
              <div className="flex flex-wrap items-center gap-3 text-sm"><Badge>{KIND_LABELS[t.kind]}</Badge><span>{t._count.certificates} geçerli belge</span>{t.isActive ? <IssueButton eventId={id} templateId={t.id} eligible={t.eligible} disabled={archived} /> : <Badge tone="neutral">Pasif</Badge>}</div>
              <TemplateForm eventId={id} template={t} disabled={archived} />
            </div>
          ))}
          <details><summary className="cursor-pointer text-sm font-semibold">Yeni şablon</summary><div className="mt-2"><TemplateForm eventId={id} disabled={archived} /></div></details>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Hak sahipleri: katılım → takımda yer alan katılımcılar; eğitim devamı → devam oranı eşiğini karşılayanlar; ödül → ödül alan oyunun takım üyeleri; diğerleri → ilgili rol. Daha önce geçerli belgesi olan kişiye ikinci kez verilmez.</p>
      </section>
      <section aria-labelledby="verilen">
        <h2 id="verilen" className="mb-3 text-lg font-semibold">Verilen belgeler ({certificates.length})</h2>
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Belge no", "Kişi", "Belge", "Tarih", "Durum", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {certificates.map((c) => (
                <tr key={c.id} className="border-b align-top">
                  <td className="p-3 font-mono text-xs"><Link href={"/verify/" + c.verifyCode} className="underline">{c.number}</Link></td>
                  <td className="p-3">{c.recipientName}</td>
                  <td className="p-3">{c.title}{c.detail ? " · " + c.detail : ""}</td>
                  <td className="p-3">{formatDateTime(c.issuedAt)}</td>
                  <td className="p-3">{c.status === "VALID" ? <Badge tone="success">Geçerli</Badge> : <><Badge tone="danger">İptal</Badge><span className="block text-xs text-muted-foreground">{c.revokedReason}</span></>}</td>
                  <td className="p-3"><a href={`/certificates/${c.id}/pdf`} className="underline">PDF</a>{c.status === "VALID" ? <RevokeForm eventId={id} certificateId={c.id} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!certificates.length ? <p className="p-4 text-sm text-muted-foreground">Henüz belge verilmedi.</p> : null}
        </div>
      </section>
    </>
  );
}
