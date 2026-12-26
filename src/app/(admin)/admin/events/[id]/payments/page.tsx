import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { ExportLinks } from "@/components/shared/export-links";
import { Badge } from "@/components/ui/badge";
import { DurationReviewForm, PaymentStatusForm, RateForm } from "@/components/forms/payment-forms";
import { DURATION_STATUS_LABELS, DURATION_STATUS_TONES, PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES } from "@/config/training";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getEventPayments } from "@/modules/payments/queries";
import { formatCurrency, formatDate, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Eğitmen hakedişleri" };

function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty: boolean }) {
  return (
    <div className="overflow-x-auto border">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted"><tr>{head.map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty ? <p className="p-4 text-sm text-muted-foreground">Kayıt yok.</p> : null}
    </div>
  );
}

export default async function EventPaymentsPage({ params }: PageProps<"/admin/events/[id]/payments">) {
  const id = uuidParamOr404((await params).id);
  const data = await or404(getEventPayments(await requireActor(), id));
  const archived = data.event.publishStatus === "ARCHIVED";
  const pendingApprovals = data.approvals.filter((a) => a.status === "REPORTED");
  return (
    <>
      <PageHeader title="Eğitmen hakedişleri" description={data.event.name} actions={<><Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link><ExportLinks href={"/admin/events/" + id + "/payments/export"} /></>} />
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Toplam eğitim maliyeti", data.totals.cost], ["Ödeme bekleyen", data.totals.pending], ["Onaylanan", data.totals.approved], ["Ödenen", data.totals.paid]].map(([label, value]) => (
          <div key={label} className="border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(value)}</p></div>
        ))}
      </div>

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Onay bekleyen süre bildirimleri ({pendingApprovals.length})</h2>
        <div className="grid gap-4">
          {pendingApprovals.map((a) => {
            const planned = Math.round((a.training.endsAt.getTime() - a.training.startsAt.getTime()) / 60000);
            return (
              <div key={a.id} className="border bg-card p-4">
                <p className="mb-2 text-sm"><span className="font-semibold">{a.instructor.name}</span> · {a.training.title} · {formatDate(a.training.startsAt)} · planlanan {planned} dk · bildirilen <span className="font-semibold">{a.reportedMinutes} dk</span>{a.instructorNote ? " · " + a.instructorNote : ""}</p>
                {!archived ? <DurationReviewForm eventId={id} approvalId={a.id} reported={a.reportedMinutes} /> : null}
              </div>
            );
          })}
          {!pendingApprovals.length ? <p className="text-sm text-muted-foreground">Onay bekleyen bildirim yok.</p> : null}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Hakedişler</h2>
        <Table head={["Eğitmen", "Eğitim", "Onaylı süre", "Saatlik ücret", "Hakediş", "Durum", "İşlem"]} empty={!data.payments.length}>
          {data.payments.map((p) => (
            <tr key={p.id} className="border-b align-top">
              <td className="p-3">{p.user.name}</td>
              <td className="p-3">{p.training.title}<p className="text-xs text-muted-foreground">{formatDate(p.training.startsAt)}</p></td>
              <td className="p-3 tabular-nums">{p.minutes} dk</td>
              <td className="p-3 tabular-nums">{formatCurrency(p.hourlyRate.toString())}</td>
              <td className="p-3 font-semibold tabular-nums">{formatCurrency(p.amount.toString())}</td>
              <td className="p-3"><Badge tone={PAYMENT_STATUS_TONES[p.status]}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>{p.paidAt ? <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(p.paidAt)}</p> : null}{p.note ? <p className="mt-1 text-xs text-muted-foreground">{p.note}</p> : null}</td>
              <td className="p-3">{(p.status === "PENDING" || p.status === "APPROVED") && !archived ? <PaymentStatusForm eventId={id} paymentId={p.id} status={p.status} /> : null}</td>
            </tr>
          ))}
        </Table>
        <p className="mt-2 text-xs text-muted-foreground">Hatalı onayı düzeltmek için hakedişi gerekçeyle iptal edin; süre bildirimi yeniden açılır ve yeniden onaylandığında yeni hakediş oluşur. İptal edilen kayıt geçmişte kalır.</p>
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Kişi bazlı toplamlar</h2>
        <Table head={["Eğitmen", "Toplam onaylı süre", "Toplam hakediş"]} empty={!data.byInstructor.length}>
          {data.byInstructor.map((r) => <tr key={r.id} className="border-b"><td className="p-3">{r.name}</td><td className="p-3 tabular-nums">{Math.floor(r.minutes / 60)} sa {r.minutes % 60} dk</td><td className="p-3 tabular-nums">{formatCurrency(r.amount)}</td></tr>)}
        </Table>
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Ücret tarifeleri</h2>
        {data.instructors.length ? <div className="mb-4"><RateForm eventId={id} instructors={data.instructors} trainings={data.trainings} disabled={archived} /></div> : <p className="mb-4 text-sm text-muted-foreground">Etkinlik ekibinde eğitmen yok.</p>}
        <Table head={["Eğitmen", "Kapsam", "Saatlik ücret", "Tanımlandığı an"]} empty={!data.rates.length}>
          {data.rates.map((r) => <tr key={r.id} className="border-b"><td className="p-3">{r.user.name}</td><td className="p-3">{r.training?.title ?? "Genel"}</td><td className="p-3 tabular-nums">{formatCurrency(r.hourlyRate.toString())}</td><td className="p-3">{formatDateTime(r.createdAt)}</td></tr>)}
        </Table>
        <p className="mt-2 text-xs text-muted-foreground">Tarifeler silinmez; en son tanımlanan geçerlidir. Eğitmen ve yardımcı eğitmen ücretleri kişi bazlı ayrı tanımlanır.</p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Tüm süre bildirimleri</h2>
        <Table head={["Eğitmen", "Eğitim", "Bildirilen", "Onaylanan", "Durum"]} empty={!data.approvals.length}>
          {data.approvals.map((a) => <tr key={a.id} className="border-b"><td className="p-3">{a.instructor.name}</td><td className="p-3">{a.training.title}</td><td className="p-3 tabular-nums">{a.reportedMinutes} dk</td><td className="p-3 tabular-nums">{a.approvedMinutes ?? "—"}</td><td className="p-3"><Badge tone={DURATION_STATUS_TONES[a.status]}>{DURATION_STATUS_LABELS[a.status]}</Badge>{a.reviewNote ? <p className="mt-1 text-xs text-muted-foreground">{a.reviewNote}</p> : null}</td></tr>)}
        </Table>
      </section>
    </>
  );
}
