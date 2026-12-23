import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { ExportLinks } from "@/components/shared/export-links";
import { Badge } from "@/components/ui/badge";
import { AttendanceWarningsButton } from "@/components/forms/payment-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getEventAttendanceReport } from "@/modules/attendance/queries";

export const metadata: Metadata = { title: "Yoklama raporu" };

export default async function AttendanceReportPage({ params, searchParams }: PageProps<"/admin/events/[id]/attendance">) {
  const id = uuidParamOr404((await params).id);
  const onlyWarnings = (await searchParams).filter === "warning";
  const report = await or404(getEventAttendanceReport(await requireActor(), id));
  const warned = report.rows.filter((r) => r.warning);
  const rows = onlyWarnings ? warned : report.rows;
  return (
    <>
      <PageHeader
        title="Yoklama ve devam raporu"
        description={`${report.event.name} · ${report.heldCount} gerçekleşen oturum · zorunlu oran %${report.minRate} · geç kalma eşiği ${report.event.settings?.lateThresholdMinutes ?? 15} dk`}
        actions={<><Link href={"/admin/events/" + id + "/trainings"} className="text-sm underline">Eğitim programı</Link><ExportLinks href={"/admin/events/" + id + "/attendance/export"} /></>}
      />
      <p className="mb-4 max-w-3xl text-sm text-muted-foreground">Devam oranı = (katıldı + geç) / (gerçekleşen oturum − mazeretli). Kaydı olmayan oturum “katılmadı” sayılır. Oran ve eşik etkinlik ayarlarından değiştirilebilir.</p>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Link href={"/admin/events/" + id + "/attendance" + (onlyWarnings ? "" : "?filter=warning")} className="text-sm underline">{onlyWarnings ? "Tüm katılımcılar" : "Yalnızca koşulu sağlamayanlar (" + warned.length + ")"}</Link>
        <AttendanceWarningsButton eventId={id} count={warned.length} />
      </div>
      <div className="overflow-x-auto border">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted"><tr>{["Katılımcı", "Katıldı", "Geç", "Mazeretli", "Katılmadı", "Oran", "Durum"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b">
                <td className="p-3">{r.name}<p className="text-xs text-muted-foreground">{r.email}</p></td>
                <td className="p-3 tabular-nums">{r.summary.present}</td>
                <td className="p-3 tabular-nums">{r.summary.late}</td>
                <td className="p-3 tabular-nums">{r.summary.excused}</td>
                <td className="p-3 tabular-nums">{r.summary.absent}</td>
                <td className="p-3 tabular-nums">{r.summary.rate === null ? "—" : "%" + r.summary.rate}</td>
                <td className="p-3">{r.summary.rate === null ? <Badge>Oturum yok</Badge> : r.warning ? <Badge tone="danger">Koşul sağlanmıyor</Badge> : <Badge tone="success">Uygun</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <p className="p-4 text-sm text-muted-foreground">Gösterilecek katılımcı yok.</p> : null}
      </div>
    </>
  );
}
