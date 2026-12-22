import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { CategoryForm, DefaultCategoriesButton, SponsorForm, TransactionForm, VoidTransactionForm } from "@/components/forms/operations-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getSponsorsBudgetAdmin } from "@/modules/sponsors/queries";
import { BUDGET_KIND_LABELS, CONTRIBUTION_LABELS } from "@/modules/sponsors/schemas";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatCurrency, formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Sponsor ve bütçe" };

function Stat({ label, value, tone }: { label: string; value: string; tone?: "danger" }) {
  return <div className="border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className={"mt-1 font-display text-2xl " + (tone === "danger" ? "text-error" : "")}>{value}</p></div>;
}

export default async function SponsorsBudgetPage({ params }: PageProps<"/admin/events/[id]/sponsors">) {
  const id = uuidParamOr404((await params).id);
  const { event, sponsors, categories, transactions, summary } = await or404(getSponsorsBudgetAdmin(await requireActor(), id));
  const archived = event.publishStatus === "ARCHIVED";
  const today = toLocalDateTimeInput(new Date()).slice(0, 10);
  return (
    <>
      <PageHeader title="Sponsor ve bütçe" description={event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />
      <section aria-labelledby="ozet" className="mb-10">
        <h2 id="ozet" className="mb-3 text-lg font-semibold">Bütçe özeti</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={`Gelir (plan ${formatCurrency(summary.plannedIncome)})`} value={formatCurrency(summary.income)} />
          <Stat label={`Gider (plan ${formatCurrency(summary.plannedExpense)})`} value={formatCurrency(summary.expense)} />
          <Stat label={`Eğitmen hakedişleri (ödenen ${formatCurrency(summary.instructorPaid)})`} value={formatCurrency((Number(summary.instructorPaid) + Number(summary.instructorPending)).toFixed(2))} />
          <Stat label="Bakiye (gelir − gider − hakediş)" value={formatCurrency(summary.balance)} tone={summary.balance.startsWith("-") ? "danger" : undefined} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Sponsor nakdi taahhüdü {formatCurrency(summary.sponsorPledged)}; sponsora bağlı tahsil edilen {formatCurrency(summary.sponsorReceived)}. Eğitmen hakedişleri Hakediş ekranından gelir, bütçeye ayrıca girilmez.</p>
      </section>

      <section aria-labelledby="sponsorlar" className="mb-10">
        <h2 id="sponsorlar" className="mb-3 text-lg font-semibold">Sponsorlar ({sponsors.filter((s) => s.isActive).length})</h2>
        <div className="grid gap-4">
          {sponsors.map((s) => (
            <div key={s.id} className="grid gap-2">
              <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{s.name}</strong><Badge>{CONTRIBUTION_LABELS[s.contribution]}</Badge>{s.cashAmount ? <span>{formatCurrency(s.cashAmount.toFixed(2))}</span> : null}{!s.isActive ? <Badge tone="neutral">Pasif</Badge> : null}{!s.isPublic ? <Badge tone="neutral">Gizli</Badge> : null}{s.logoKey ? <Badge tone="success">Logo var</Badge> : null}</div>
              <details><summary className="cursor-pointer text-sm text-muted-foreground">Düzenle</summary><div className="mt-2"><SponsorForm eventId={id} disabled={archived} sponsor={{ ...s, cashAmount: s.cashAmount?.toFixed(2) ?? null }} /></div></details>
            </div>
          ))}
          <details open={!sponsors.length}><summary className="cursor-pointer text-sm font-semibold">Yeni sponsor</summary><div className="mt-2"><SponsorForm eventId={id} disabled={archived} /></div></details>
        </div>
      </section>

      <section aria-labelledby="kategoriler" className="mb-10">
        <h2 id="kategoriler" className="mb-3 text-lg font-semibold">Kategoriler</h2>
        {!categories.length && !archived ? <div className="mb-3"><DefaultCategoriesButton eventId={id} /></div> : null}
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Kategori", "Tür", "Planlanan", "Gerçekleşen", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className="border-b align-top">
                  <td className="p-3">{c.name}{!c.isActive ? " (pasif)" : ""}</td><td className="p-3">{BUDGET_KIND_LABELS[c.kind]}</td>
                  <td className="p-3">{formatCurrency(c.plannedAmount.toFixed(2))}</td>
                  <td className={"p-3 " + (c.kind === "EXPENSE" && c.plannedAmount.gt(0) && Number(c.actual) > Number(c.plannedAmount) ? "font-semibold text-error" : "")}>{formatCurrency(c.actual)}</td>
                  <td className="p-3"><details><summary className="cursor-pointer text-muted-foreground">Düzenle</summary><div className="mt-2 min-w-96"><CategoryForm eventId={id} disabled={archived} category={{ ...c, plannedAmount: c.plannedAmount.toFixed(2) }} /></div></details></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold">Yeni kategori</summary><div className="mt-2"><CategoryForm eventId={id} disabled={archived} /></div></details>
      </section>

      <section aria-labelledby="hareketler">
        <h2 id="hareketler" className="mb-3 text-lg font-semibold">Gelir ve gider kayıtları</h2>
        <div className="mb-4"><TransactionForm eventId={id} disabled={archived} today={today} categories={categories.filter((c) => c.isActive)} sponsors={sponsors.filter((s) => s.isActive)} /></div>
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Tarih", "Kategori", "Açıklama", "Tutar", "Kaydeden", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id} className={"border-b align-top " + (t.status === "VOIDED" ? "text-muted-foreground line-through" : "")}>
                  <td className="p-3">{formatDate(t.occurredAt)}</td>
                  <td className="p-3">{BUDGET_KIND_LABELS[t.category.kind]} · {t.category.name}</td>
                  <td className="p-3">{t.description}{t.sponsor ? ` (${t.sponsor.name})` : ""}{t.reference ? <span className="block text-xs">No: {t.reference}</span> : null}{t.voidReason ? <span className="block text-xs no-underline">İptal: {t.voidReason}</span> : null}</td>
                  <td className="p-3 whitespace-nowrap">{t.category.kind === "EXPENSE" ? "−" : "+"}{formatCurrency(t.amount.toFixed(2))}</td>
                  <td className="p-3">{t.createdBy.name}</td>
                  <td className="p-3">{t.status === "ACTIVE" && !archived ? <VoidTransactionForm eventId={id} transactionId={t.id} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!transactions.length ? <p className="p-4 text-sm text-muted-foreground">Henüz kayıt yok.</p> : null}
        </div>
      </section>
    </>
  );
}
