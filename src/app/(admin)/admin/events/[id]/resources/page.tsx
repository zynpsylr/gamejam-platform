import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { AllocationForm, CateringForm, ReturnButton, WorkspaceForm } from "@/components/forms/operations-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getResourcesAdmin } from "@/modules/resources/queries";
import { canManageInventory } from "@/modules/resources/service";
import { CATERING_STATUS_LABELS, MEAL_LABELS } from "@/modules/resources/schemas";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatCurrency, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Kaynaklar ve ikram" };

export default async function ResourcesPage({ params }: PageProps<"/admin/events/[id]/resources">) {
  const id = uuidParamOr404((await params).id);
  const actor = await requireActor();
  const data = await or404(getResourcesAdmin(actor, id));
  const archived = data.event.publishStatus === "ARCHIVED";
  const open = data.allocations.filter((a) => !a.returnedAt);
  return (
    <>
      <PageHeader title="Kaynaklar ve ikram" description={data.event.name} actions={<>{canManageInventory(actor) ? <Link href="/admin/inventory" className="text-sm underline">Envanter</Link> : null}<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link></>} />
      <section aria-labelledby="ekipman" className="mb-10">
        <h2 id="ekipman" className="mb-3 text-lg font-semibold">Ekipman tahsisi ({open.length} açık)</h2>
        <div className="mb-4"><AllocationForm eventId={id} disabled={archived} equipment={data.equipment} teams={data.teams} people={data.people} /></div>
        {!data.equipment.length ? <p className="mb-3 text-sm text-muted-foreground">Envanterde kayıtlı ekipman yok. Envanter sistem yöneticisi veya kurum organizatörü tarafından girilir.</p> : null}
        <ul className="grid gap-2">
          {data.allocations.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border bg-card p-3 text-sm">
              <span><strong>{a.equipment.name}</strong> × {a.quantity} → {a.team?.name ?? a.holder?.name ?? "Etkinlik"}{a.dueAt ? " · iade " + formatDateTime(a.dueAt) : ""}{a.note ? " · " + a.note : ""}</span>
              {a.returnedAt ? <Badge tone="neutral">İade alındı {formatDateTime(a.returnedAt)}</Badge> : <ReturnButton eventId={id} allocationId={a.id} />}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="alanlar" className="mb-10">
        <h2 id="alanlar" className="mb-3 text-lg font-semibold">Takım çalışma alanları</h2>
        {!data.teams.length ? <p className="text-sm text-muted-foreground">Henüz takım yok.</p> : null}
        <div className="grid gap-3">{data.teams.map((t) => <WorkspaceForm key={t.id} eventId={id} team={t} disabled={archived} />)}</div>
      </section>

      <section aria-labelledby="ikram">
        <h2 id="ikram" className="mb-3 text-lg font-semibold">Yemek ve ikram planı</h2>
        <p className="mb-3 text-sm text-muted-foreground">Tahmini toplam (iptaller hariç): {formatCurrency(data.plannedCost)}. Gerçekleşen harcamayı Sponsor ve bütçe ekranından gider olarak girin.</p>
        <div className="grid gap-4">
          {data.catering.map((c) => (
            <div key={c.id} className="grid gap-2">
              <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{MEAL_LABELS[c.meal]}</strong><span>{formatDateTime(c.servesAt)}</span><span>{c.headcount} kişi</span><Badge tone={c.status === "CONFIRMED" ? "success" : c.status === "CANCELLED" ? "danger" : "neutral"}>{CATERING_STATUS_LABELS[c.status]}</Badge></div>
              <details><summary className="cursor-pointer text-sm text-muted-foreground">{c.menu}</summary><div className="mt-2"><CateringForm eventId={id} disabled={archived} suggestedHeadcount={data.suggestedHeadcount} plan={{ ...c, servesAt: toLocalDateTimeInput(c.servesAt), estimatedCost: c.estimatedCost?.toFixed(2) ?? null }} /></div></details>
            </div>
          ))}
          <details open={!data.catering.length}><summary className="cursor-pointer text-sm font-semibold">Yeni ikram planı</summary><div className="mt-2"><CateringForm eventId={id} disabled={archived} suggestedHeadcount={data.suggestedHeadcount} /></div></details>
        </div>
      </section>
    </>
  );
}
