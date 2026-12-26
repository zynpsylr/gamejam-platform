import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { DataTable } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { requireActor } from "@/lib/authorization";
import { systemAdminOr404 } from "@/lib/route";
import { listAuditLogs } from "@/modules/audit/queries";
import { auditFilterSchema } from "@/modules/audit/schemas";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Denetim kaydı" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const actor = await requireActor();
  systemAdminOr404(actor);
  const filter = auditFilterSchema.parse(await searchParams);
  const { rows, events, total, page, pageCount } = await listAuditLogs(actor, filter);
  return (
    <>
      <PageHeader title="Denetim kaydı" description="Kritik işlemlerin değiştirilemeyen geçmişi: kim, ne zaman, hangi kayıtta." />
      <form method="get" role="search" aria-label="Denetim kaydı filtresi" className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_14rem_auto_auto_auto] lg:items-end">
        <div><label htmlFor="q" className="mb-1 block text-xs text-muted-foreground">İşlem, kayıt türü veya kişi</label><Input id="q" name="q" defaultValue={filter.q} placeholder="payment, evaluation, Ayşe…" maxLength={100} /></div>
        <div><label htmlFor="event" className="mb-1 block text-xs text-muted-foreground">Etkinlik</label><Select id="event" name="event" defaultValue={filter.event ?? ""}><option value="">Tümü</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></div>
        <div><label htmlFor="from" className="mb-1 block text-xs text-muted-foreground">Başlangıç</label><Input id="from" name="from" type="date" defaultValue={filter.from} /></div>
        <div><label htmlFor="to" className="mb-1 block text-xs text-muted-foreground">Bitiş</label><Input id="to" name="to" type="date" defaultValue={filter.to} /></div>
        <Button type="submit" variant="secondary">Filtrele</Button>
      </form>
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Kayıt bulunamadı"
        emptyDescription="Filtreleri değiştirmeyi deneyin."
        columns={[
          { header: "Zaman", cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(r.createdAt)}</span> },
          { header: "Kişi", cell: (r) => r.actor?.name ?? "Sistem" },
          { header: "İşlem", cell: (r) => <code className="text-xs">{r.action}</code> },
          { header: "Etkinlik", cell: (r) => r.event?.name ?? "—" },
          { header: "Kayıt", cell: (r) => <span className="text-xs">{r.entityType}{r.entityId ? <span className="block font-mono text-muted-foreground">{r.entityId.slice(0, 8)}</span> : null}</span> },
          { header: "Ayrıntı", cell: (r) => (r.metadata ? <code className="block max-w-md text-xs break-words whitespace-pre-wrap text-muted-foreground">{JSON.stringify(r.metadata)}</code> : "—") },
        ]}
      />
      <Pagination page={page} pageCount={pageCount} total={total} basePath="/admin/audit" searchParams={{ q: filter.q, event: filter.event, from: filter.from, to: filter.to }} />
    </>
  );
}
