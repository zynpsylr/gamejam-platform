import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { EquipmentForm } from "@/components/forms/operations-forms";
import { requireActor } from "@/lib/authorization";
import { or404 } from "@/lib/route";
import { getInventory } from "@/modules/resources/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Envanter" };

export default async function InventoryPage() {
  const { items, active } = await or404(getInventory(await requireActor()));
  return (
    <>
      <PageHeader title="Envanter" description="Kurumun etkinliklerde kullandığı ekipman. Tahsisler etkinliklerin Kaynaklar ekranından yapılır." />
      <div className="mb-6"><EquipmentForm /></div>
      <div className="grid gap-3">
        {items.map((e) => (
          <details key={e.id} className="border bg-card p-3 text-sm">
            <summary className="cursor-pointer"><strong>{e.name}</strong> · {e.category} · {e.quantity - e.allocated}/{e.quantity} müsait{!e.isActive ? " · kullanım dışı" : ""}</summary>
            <div className="mt-3"><EquipmentForm equipment={e} /></div>
          </details>
        ))}
        {!items.length ? <p className="text-sm text-muted-foreground">Envanter boş.</p> : null}
      </div>
      <section aria-labelledby="disarida" className="mt-10">
        <h2 id="disarida" className="mb-3 text-lg font-semibold">İade bekleyenler ({active.length})</h2>
        <ul className="grid gap-2 text-sm">{active.map((a) => <li key={a.id} className="border p-3">{items.find((i) => i.id === a.equipmentId)?.name} × {a.quantity} · {a.event.name} · {a.team?.name ?? a.holder?.name ?? "etkinlik"}{a.dueAt ? " · iade " + formatDateTime(a.dueAt) : ""}</li>)}</ul>
      </section>
    </>
  );
}
