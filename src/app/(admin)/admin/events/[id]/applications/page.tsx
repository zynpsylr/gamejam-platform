import Link from "next/link";
import { requireActor, isSystemAdmin } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getApplicationAdminPage } from "@/modules/applications/queries";
import { applicationListFilterSchema, type ApplicationListFilter } from "@/modules/applications/schemas";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { ApplicationSettingsForm, ApplicationFieldForm, AcademicCatalogForm } from "@/components/forms/application-admin-forms";
import { APPLICATION_STATUS_LABELS, CATEGORY_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { formatDateTime } from "@/utils/format";

export const metadata = { title: "Başvuru yönetimi" };
export default async function ApplicationsAdminPage({ params, searchParams }: PageProps<"/admin/events/[id]/applications">) {
  const actor = await requireActor(); const id = uuidParamOr404((await params).id); const search = await searchParams;
  const filter = applicationListFilterSchema.parse(search);
  const { event, rows, total, allCount, faculties, page, pageCount } = await or404(getApplicationAdminPage(actor, id, filter));
  const active = { q: filter.q, category: filter.category, student: filter.student, status: filter.status, faculty: filter.faculty };
  const filtered = Object.values(active).some(Boolean);
  const disabled = event.publishStatus === "ARCHIVED";
  return <><PageHeader title="Başvurular" description={event.name} actions={<div className="flex flex-wrap gap-4 text-sm"><Link href={"/admin/events/" + id + "/applications/ranking"} className="font-semibold text-link underline">Değerlendirme ve sıralama</Link><Link href={"/admin/events/" + id} className="underline">Etkinlik ayarlarına dön</Link></div>} />
    <ApplicationFilters filter={filter} faculties={faculties} clearHref={filtered ? "/admin/events/" + id + "/applications" : null} />
    <div className="overflow-x-auto border"><table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">{filtered ? total + " sonuç, toplam " + allCount + " başvuru" : "Toplam " + total + " başvuru"}</caption><thead className="border-y bg-muted"><tr>{["Başvuru sahibi", "Kategori", "Öğrencilik", "Durum", "Tarih"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{rows.map(a => <tr key={a.id} className="border-b"><td className="p-3"><Link className="font-semibold text-link underline" href={"/admin/events/" + id + "/applications/" + a.id}>{a.fullName}</Link><p className="mt-1 text-xs text-muted-foreground">{a.studentNumber} · {a.faculty.name}</p></td><td className="p-3">{CATEGORY_LABELS[a.category]}</td><td className="p-3">{STUDENT_STATUS_LABELS[a.studentStatus]}</td><td className="p-3">{APPLICATION_STATUS_LABELS[a.status]}</td><td className="p-3">{formatDateTime(a.createdAt)}</td></tr>)}</tbody></table>{!rows.length ? <p className="p-5 text-muted-foreground">{filtered ? "Bu filtrelerle eşleşen başvuru yok." : "Henüz başvuru yok."}</p> : null}</div>
    <div className="mb-10"><Pagination page={page} pageCount={pageCount} total={total} searchParams={active} basePath={"/admin/events/" + id + "/applications"} /></div>
    <h2 className="mb-4 text-xl font-semibold">Etkinliğe özel form ayarları</h2><ApplicationSettingsForm eventId={id} isEnabled={event.applicationSettings?.isEnabled ?? false} domains={event.applicationSettings?.allowedEmailDomains ?? ["baun.edu.tr"]} disabled={disabled} />
    <p className="my-5 text-sm text-muted-foreground">Ad-soyad, öğrenci numarası, telefon, e-posta, fakülte, bölüm, sınıf, ortalama, kategori ve transkript temel zorunlu alanlardır. Aşağıdaki isteğe bağlı ve ek alanların görünürlüğünü / zorunluluğunu yönetebilirsin.</p>
    <div className="grid gap-4 xl:grid-cols-2">{event.applicationFields.map(field => <ApplicationFieldForm key={field.id} eventId={id} field={field} disabled={disabled} />)}<ApplicationFieldForm eventId={id} disabled={disabled} /></div>
    <h2 className="mb-4 mt-10 text-xl font-semibold">Akademik liste</h2><details className="mb-5 border p-4"><summary className="cursor-pointer text-sm">Fakülteler ve bölümler ({faculties.length})</summary><ul className="mt-4 grid gap-3 text-sm">{faculties.map(f => <li key={f.id}><strong>{f.name}{!f.isActive ? " (pasif)" : ""}</strong><ul className="mt-1 pl-4 text-muted-foreground">{f.departments.map(d => <li key={d.id}>{d.name}{!d.isActive ? " (pasif)" : ""}</li>)}</ul></li>)}</ul></details>
    {isSystemAdmin(actor) ? <AcademicCatalogForm eventId={id} disabled={disabled} /> : <p className="text-sm text-muted-foreground">Ortak fakülte ve bölüm listesini sistem yöneticisi düzenler.</p>}
  </>;
}

/** GET formu: JavaScript olmadan da çalışır; filtreler adreste kaldığı için bağlantı paylaşılabilir. */
function ApplicationFilters({ filter, faculties, clearHref }: { filter: ApplicationListFilter; faculties: { id: string; name: string }[]; clearHref: string | null }) {
  const selects = [
    { name: "category", label: "Kategori", value: filter.category, options: Object.entries(CATEGORY_LABELS) },
    { name: "student", label: "Öğrencilik", value: filter.student, options: Object.entries(STUDENT_STATUS_LABELS) },
    { name: "status", label: "Durum", value: filter.status, options: Object.entries(APPLICATION_STATUS_LABELS) },
    { name: "faculty", label: "Fakülte", value: filter.faculty, options: faculties.map(f => [f.id, f.name]) },
  ];
  return <form method="get" role="search" aria-label="Başvurularda ara" className="mb-4 grid gap-3 border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
    <div className="grid gap-1.5 sm:col-span-2 lg:col-span-4"><Label htmlFor="q">Ad, öğrenci numarası veya e-posta</Label><Input id="q" name="q" type="search" maxLength={100} defaultValue={filter.q} /></div>
    {selects.map(s => <div key={s.name} className="grid gap-1.5"><Label htmlFor={"filter-" + s.name}>{s.label}</Label><Select id={"filter-" + s.name} name={s.name} defaultValue={s.value ?? ""}><option value="">Hepsi</option>{s.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></div>)}
    <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-4"><Button type="submit" variant="secondary">Filtrele</Button>{clearHref ? <Link href={clearHref} className="text-sm underline">Filtreleri temizle</Link> : null}</div>
  </form>;
}
