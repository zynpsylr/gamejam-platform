import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { ExportLinks } from "@/components/shared/export-links";
import { BarList } from "@/components/reports/bar-list";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireActor } from "@/lib/authorization";
import { getYearlyComparison } from "@/modules/reports/queries";
import { yearRangeSchema } from "@/modules/reports/schemas";
import { formatCurrency } from "@/utils/format";

export const metadata: Metadata = { title: "Yıllık karşılaştırma" };

export default async function YearlyReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const range = yearRangeSchema.parse(await searchParams);
  const rows = await getYearlyComparison(await requireActor(), range);
  const query = new URLSearchParams(Object.entries(range).filter(([, v]) => v).map(([k, v]) => [k, String(v)])).toString();
  const label = (r: (typeof rows)[number]) => `${r.year} · ${r.name}`;
  const measures = [
    ["Başvuru", (r: (typeof rows)[number]) => r.applications],
    ["Kabul", (r: (typeof rows)[number]) => r.accepted],
    ["Takım", (r: (typeof rows)[number]) => r.teams],
    ["Teslim edilen oyun", (r: (typeof rows)[number]) => r.games],
    ["Eğitim saati", (r: (typeof rows)[number]) => r.trainingHours],
  ] as const;
  return (
    <>
      <PageHeader title="Yıllık karşılaştırma" description="Yönettiğiniz, yayınlanmış ve arşivlenmiş etkinlikler" actions={<ExportLinks href="/admin/reports/export" query={query} />} />
      <form className="mb-6 flex flex-wrap items-end gap-3" aria-label="Yıl filtresi">
        <FormField id="report-from" label="İlk yıl"><Input id="report-from" name="from" type="number" min={2000} max={2100} defaultValue={range.from} className="w-28" /></FormField>
        <FormField id="report-to" label="Son yıl"><Input id="report-to" name="to" type="number" min={2000} max={2100} defaultValue={range.to} className="w-28" /></FormField>
        <Button type="submit" variant="outline">Filtrele</Button>
        {query ? <Link href="/admin/reports" className="text-sm underline">Filtreyi temizle</Link> : null}
      </form>
      {!rows.length ? <p className="text-sm text-muted-foreground">Karşılaştırılacak etkinlik yok.</p> : (
        <>
          <div className="mb-8 grid gap-4 lg:grid-cols-2">
            {measures.map(([title, pick]) => <BarList key={title} title={title} bars={rows.map((r) => ({ label: label(r), value: pick(r) }))} />)}
            <BarList title="Gider" bars={rows.map((r) => ({ label: label(r), value: Number(r.expense) }))} format={(v) => formatCurrency(v)} />
          </div>
          <div className="overflow-x-auto border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Etkinliklere göre karşılaştırma tablosu</caption>
              <thead className="border-b bg-muted"><tr>{["Yıl", "Etkinlik", "Başvuru", "Kabul", "Katılımcı", "Takım", "Oyun", "Eğitim saati", "Gider"].map((h) => <th key={h} scope="col" className="p-3">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b">
                    <td className="p-3">{r.year}</td><td className="p-3"><Link href={`/admin/events/${r.id}/reports`} className="underline">{r.name}</Link></td>
                    <td className="p-3 tabular-nums">{r.applications}</td><td className="p-3 tabular-nums">{r.accepted}</td><td className="p-3 tabular-nums">{r.participants}</td><td className="p-3 tabular-nums">{r.teams}</td><td className="p-3 tabular-nums">{r.games}</td><td className="p-3 tabular-nums">{r.trainingHours.toLocaleString("tr-TR")}</td><td className="p-3 tabular-nums">{formatCurrency(r.expense)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
