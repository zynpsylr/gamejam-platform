import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { ExportLinks } from "@/components/shared/export-links";
import { DailyColumns } from "@/components/reports/daily-columns";
import { BarList } from "@/components/reports/bar-list";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getEventReport } from "@/modules/reports/queries";
import { formatCurrency } from "@/utils/format";

export const metadata: Metadata = { title: "Raporlar" };

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="border bg-card p-4"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-display text-2xl tabular-nums">{value}</dd>{hint ? <dd className="text-xs text-muted-foreground">{hint}</dd> : null}</div>;
}
const pct = (v: number | null) => (v === null ? "—" : `%${v}`);

export default async function EventReportsPage({ params }: PageProps<"/admin/events/[id]/reports">) {
  const id = uuidParamOr404((await params).id);
  const r = await or404(getEventReport(await requireActor(), id));
  return (
    <>
      <PageHeader title="Raporlar" description={r.event.name} actions={<><ExportLinks href={`/admin/events/${id}/reports/export`} /><a href={`/admin/events/${id}/reports/pdf`} className="text-sm underline">PDF özet</a><Link href="/admin/reports" className="text-sm underline">Yıllık karşılaştırma</Link><Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link></>} />
      <section aria-labelledby="r-basvuru" className="mb-10">
        <h2 id="r-basvuru" className="mb-3 text-lg font-semibold">Başvuru ve kabul</h2>
        <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Başvuru" value={r.applications.total.toLocaleString("tr-TR")} />
          <Tile label="Kabul oranı" value={pct(r.applications.acceptanceRate)} hint={`${r.applications.accepted} kabul`} />
          <Tile label="Katılımını onaylayan" value={r.admissions.confirmed.toLocaleString("tr-TR")} />
          <Tile label="Daha önce başvurmuş" value={r.applications.repeat.toLocaleString("tr-TR")} hint="Önceki etkinliklere de başvuran öğrenci" />
        </dl>
        <div className="mb-4"><DailyColumns title="Günlük başvuru" days={r.applications.byDay} /></div>
        <div className="grid gap-4 lg:grid-cols-2">
          <BarList title="Başvuru durumu" bars={r.applications.byStatus} />
          <BarList title="Kategori" bars={r.applications.byCategory} />
          <BarList title="Fakülte dağılımı" bars={r.applications.byFaculty} />
          <BarList title="Bölüm dağılımı" bars={r.applications.byDepartment} />
          <BarList title="Sınıf dağılımı" bars={r.applications.byGrade} />
          <BarList title="Kabul daveti sonuçları" bars={r.admissions.byStatus} />
        </div>
      </section>
      <section aria-labelledby="r-egitim" className="mb-10">
        <h2 id="r-egitim" className="mb-3 text-lg font-semibold">Eğitim, devam ve hakediş</h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Eğitim" value={`${r.training.count}`} hint={`${r.training.completed} tamamlandı · ${r.training.hours.toLocaleString("tr-TR")} saat`} />
          <Tile label="Ortalama devam" value={pct(r.training.averageAttendance)} hint={`${r.training.sessionsHeld} yoklama oturumu`} />
          <Tile label={`Devam şartı (%${r.training.minRate}) altında`} value={`${r.training.belowRequirement}`} hint={`${r.training.participants} katılımcıdan`} />
          <Tile label="Hakediş (ödenen / bekleyen)" value={formatCurrency(r.payments.paid)} hint={`Bekleyen ${formatCurrency(r.payments.pending)}`} />
        </dl>
      </section>
      <section aria-labelledby="r-yarisma" className="mb-10">
        <h2 id="r-yarisma" className="mb-3 text-lg font-semibold">Takım, teslim ve jüri</h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Takım" value={`${r.teams.count}`} hint={r.teams.averageSize ? `ortalama ${r.teams.averageSize.toLocaleString("tr-TR")} üye` : undefined} />
          <Tile label="Teslim edilen oyun" value={`${r.games.submitted}`} hint={`${r.games.notSubmitted} takım teslim etmedi · ${r.games.published} yayında`} />
          <Tile label="Jüri tamamlanma" value={pct(r.jury.completion)} hint={`${r.jury.evaluations}/${r.jury.assignments} değerlendirme`} />
          <Tile label="Halk oyu" value={`${r.jury.votes}`} />
        </dl>
      </section>
      <section aria-labelledby="r-butce">
        <h2 id="r-butce" className="mb-3 text-lg font-semibold">Bütçe</h2>
        <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Gelir" value={formatCurrency(r.budget.income)} />
          <Tile label="Gider" value={formatCurrency(r.budget.expense)} />
          <Tile label="Eğitmen hakedişleri" value={formatCurrency(r.budget.instructor)} />
          <Tile label="Bakiye" value={formatCurrency(r.budget.balance)} />
        </dl>
        <BarList title="Kategoriye göre gider" bars={r.budget.expenseByCategory} format={(v) => formatCurrency(v)} />
      </section>
    </>
  );
}
