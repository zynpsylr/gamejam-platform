import Link from "next/link";
import { requireActor, isSystemAdmin } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getApplicationAdminPage } from "@/modules/applications/queries";
import { PageHeader } from "@/components/shared/page-header";
import { ApplicationSettingsForm, ApplicationFieldForm, AcademicCatalogForm } from "@/components/forms/application-admin-forms";
import { APPLICATION_STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { formatDateTime } from "@/utils/format";

export const metadata = { title: "Başvuru yönetimi" };
export default async function ApplicationsAdminPage({ params, searchParams }: PageProps<"/admin/events/[id]/applications">) {
  const actor = await requireActor(); const id = uuidParamOr404((await params).id); const search = await searchParams;
  const page = Math.min(10000, Math.max(1, Math.floor(Number(search.page) || 1)));
  const { event, rows, total, faculties, pageCount } = await or404(getApplicationAdminPage(actor, id, page));
  const disabled = event.publishStatus === "ARCHIVED";
  return <><PageHeader title="Başvurular" description={event.name} actions={<div className="flex flex-wrap gap-4 text-sm"><Link href={"/admin/events/" + id + "/applications/ranking"} className="font-semibold text-link underline">Değerlendirme ve sıralama</Link><Link href={"/admin/events/" + id} className="underline">Etkinlik ayarlarına dön</Link></div>} />
    <div className="mb-10 overflow-x-auto border"><table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">Toplam {total} başvuru</caption><thead className="border-y bg-muted"><tr>{["Başvuru sahibi", "Kategori", "Öğrencilik", "Durum", "Tarih"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{rows.map(a => <tr key={a.id} className="border-b"><td className="p-3"><Link className="font-semibold text-link underline" href={"/admin/events/" + id + "/applications/" + a.id}>{a.fullName}</Link><p className="mt-1 text-xs text-muted-foreground">{a.studentNumber} · {a.faculty.name}</p></td><td className="p-3">{a.category === "PROGRAMMER" ? "Programcı" : "Tasarımcı"}</td><td className="p-3">{STUDENT_STATUS_LABELS[a.studentStatus]}</td><td className="p-3">{APPLICATION_STATUS_LABELS[a.status]}</td><td className="p-3">{formatDateTime(a.createdAt)}</td></tr>)}</tbody></table>{!rows.length ? <p className="p-5 text-muted-foreground">Henüz başvuru yok.</p> : null}</div>
    {pageCount > 1 ? <nav className="mb-8 flex gap-5 text-sm" aria-label="Başvuru sayfaları">{page > 1 ? <Link href={"?page=" + (page - 1)}>Önceki</Link> : null}<span>{page} / {pageCount}</span>{page < pageCount ? <Link href={"?page=" + (page + 1)}>Sonraki</Link> : null}</nav> : null}
    <h2 className="mb-4 text-xl font-semibold">Etkinliğe özel form ayarları</h2><ApplicationSettingsForm eventId={id} isEnabled={event.applicationSettings?.isEnabled ?? false} domains={event.applicationSettings?.allowedEmailDomains ?? ["baun.edu.tr"]} disabled={disabled} />
    <p className="my-5 text-sm text-muted-foreground">Ad-soyad, öğrenci numarası, telefon, e-posta, fakülte, bölüm, sınıf, ortalama, kategori ve transkript temel zorunlu alanlardır. Aşağıdaki isteğe bağlı ve ek alanların görünürlüğünü / zorunluluğunu yönetebilirsin.</p>
    <div className="grid gap-4 xl:grid-cols-2">{event.applicationFields.map(field => <ApplicationFieldForm key={field.id} eventId={id} field={field} disabled={disabled} />)}<ApplicationFieldForm eventId={id} disabled={disabled} /></div>
    <h2 className="mb-4 mt-10 text-xl font-semibold">Akademik liste</h2><details className="mb-5 border p-4"><summary className="cursor-pointer text-sm">Fakülteler ve bölümler ({faculties.length})</summary><ul className="mt-4 grid gap-3 text-sm">{faculties.map(f => <li key={f.id}><strong>{f.name}{!f.isActive ? " (pasif)" : ""}</strong><ul className="mt-1 pl-4 text-muted-foreground">{f.departments.map(d => <li key={d.id}>{d.name}{!d.isActive ? " (pasif)" : ""}</li>)}</ul></li>)}</ul></details>
    {isSystemAdmin(actor) ? <AcademicCatalogForm eventId={id} disabled={disabled} /> : <p className="text-sm text-muted-foreground">Ortak fakülte ve bölüm listesini sistem yöneticisi düzenler.</p>}
  </>;
}
