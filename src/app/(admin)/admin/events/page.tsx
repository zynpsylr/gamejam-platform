import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { ListFilters } from "@/components/shared/list-filters";
import { Pagination } from "@/components/shared/pagination";
import { PhaseBadge, PublishStatusBadge } from "@/components/shared/status-badge";
import { DataTable } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { PUBLISH_STATUS_LABELS } from "@/config/events";
import { isSystemAdmin, requireActor } from "@/lib/authorization";
import { listManageableEvents } from "@/modules/events/queries";
import { eventListFilterSchema } from "@/modules/events/schemas";
import { formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Etkinlikler" };

export default async function EventsPage({ searchParams }: PageProps<"/admin/events">) {
  const actor = await requireActor();
  const filter = eventListFilterSchema.parse(await searchParams);
  const result = await listManageableEvents(actor, filter);

  return (
    <>
      <PageHeader
        title="Etkinlikler"
        actions={
          isSystemAdmin(actor) ? (
            <Button asChild>
              <Link href="/admin/events/new">Yeni etkinlik</Link>
            </Button>
          ) : null
        }
      />
      <ListFilters
        q={filter.q}
        status={filter.status}
        placeholder="Etkinlik adı ara"
        statusOptions={Object.entries(PUBLISH_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
      />
      <DataTable
        rows={result.rows}
        rowKey={(row) => row.id}
        emptyTitle="Etkinlik bulunamadı"
        emptyDescription={isSystemAdmin(actor) ? "Yeni bir etkinlik oluşturabilir veya filtreleri değiştirebilirsiniz." : "Organizatörü olduğunuz bir etkinlik yok."}
        columns={[
          {
            header: "Etkinlik",
            cell: (row) => (
              <Link href={`/admin/events/${row.id}`} className="font-medium hover:underline">
                {row.name}
              </Link>
            ),
          },
          { header: "Yıl", cell: (row) => row.year },
          { header: "Yayın", cell: (row) => <PublishStatusBadge status={row.publishStatus} /> },
          { header: "Aşama", cell: (row) => <PhaseBadge phase={row.phase} /> },
          { header: "Tarihler", cell: (row) => `${formatDate(row.startsAt)} – ${formatDate(row.endsAt)}`, className: "hidden md:table-cell" },
        ]}
      />
      <Pagination page={result.page} pageCount={result.pageCount} total={result.total} basePath="/admin/events" searchParams={{ q: filter.q, status: filter.status }} />
    </>
  );
}
