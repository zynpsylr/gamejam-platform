import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { DURATION_STATUS_LABELS, DURATION_STATUS_TONES, PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES } from "@/config/training";
import { requireActor } from "@/lib/authorization";
import { getMyPayments } from "@/modules/payments/queries";
import { formatCurrency, formatDate, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Hakedişlerim" };

export default async function MyPaymentsPage() {
  const { approvals, payments, totals } = await getMyPayments(await requireActor());
  return (
    <>
      <PageHeader title="Hakedişlerim" description="Yalnızca kendi süre bildirimlerin ve ödemelerin. Tutar, süre onaylandığı andaki saatlik ücretle sabitlenir." />
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <div className="border bg-card p-4"><p className="text-sm text-muted-foreground">Ödeme bekleyen</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(totals.pending)}</p></div>
        <div className="border bg-card p-4"><p className="text-sm text-muted-foreground">Onaylanan</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(totals.approved)}</p></div>
        <div className="border bg-card p-4"><p className="text-sm text-muted-foreground">Ödenen</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(totals.paid)}</p></div>
      </div>
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Hakedişler</h2>
        {payments.length ? (
          <div className="overflow-x-auto border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted"><tr>{["Eğitim", "Süre", "Saatlik ücret", "Tutar", "Durum"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="p-3">{p.training.title}<p className="text-xs text-muted-foreground">{p.training.event.name} · {formatDate(p.training.startsAt)}</p></td>
                    <td className="p-3 tabular-nums">{p.minutes} dk</td>
                    <td className="p-3 tabular-nums">{formatCurrency(p.hourlyRate.toString())}</td>
                    <td className="p-3 font-semibold tabular-nums">{formatCurrency(p.amount.toString())}</td>
                    <td className="p-3"><Badge tone={PAYMENT_STATUS_TONES[p.status]}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>{p.paidAt ? <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(p.paidAt)}</p> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="Henüz hakediş yok" description="Süre bildirimin organizatör tarafından onaylandığında hakedişin burada oluşur." />}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Süre bildirimlerim</h2>
        {approvals.length ? (
          <ul className="grid gap-2">
            {approvals.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border bg-card p-3 text-sm">
                <span><Link href={"/trainings/" + a.training.id} className="text-link underline">{a.training.title}</Link> · {a.training.event.name} · bildirilen {a.reportedMinutes} dk{a.approvedMinutes !== null ? " · onaylanan " + a.approvedMinutes + " dk" : ""}{a.reviewNote ? " · " + a.reviewNote : ""}</span>
                <Badge tone={DURATION_STATUS_TONES[a.status]}>{DURATION_STATUS_LABELS[a.status]}</Badge>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Henüz süre bildirmedin. Tamamlanan eğitim sayfasından bildirebilirsin.</p>}
      </section>
    </>
  );
}
