import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { ListFilters } from "@/components/shared/list-filters";
import { Pagination } from "@/components/shared/pagination";
import { ActiveBadge } from "@/components/shared/status-badge";
import { DataTable } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/config/roles";
import { requireActor } from "@/lib/authorization";
import { systemAdminOr404 } from "@/lib/route";
import { listUsers } from "@/modules/users/queries";
import { userListFilterSchema } from "@/modules/users/schemas";
import { formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Kullanıcılar" };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const actor = await requireActor();
  systemAdminOr404(actor);
  const params = await searchParams;
  const filter = userListFilterSchema.parse(params);
  const result = await listUsers(actor, filter);

  return (
    <>
      <PageHeader
        title="Kullanıcılar"
        description="Hesaplar yalnızca yöneticiler tarafından oluşturulur; kullanıcı şifresini aktivasyon bağlantısıyla belirler."
        actions={
          <Button asChild>
            <Link href="/admin/users/new">Kullanıcı oluştur</Link>
          </Button>
        }
      />
      <ListFilters
        q={filter.q}
        status={filter.status}
        placeholder="Ad veya e-posta ara"
        statusOptions={[
          { value: "active", label: "Aktif" },
          { value: "inactive", label: "Pasif" },
        ]}
      />
      <DataTable
        rows={result.rows}
        rowKey={(row) => row.id}
        emptyTitle="Kullanıcı bulunamadı"
        emptyDescription="Arama ölçütlerini değiştirmeyi deneyin."
        columns={[
          {
            header: "Ad soyad",
            cell: (row) => (
              <Link href={`/admin/users/${row.id}`} className="font-medium hover:underline">
                {row.name}
              </Link>
            ),
          },
          { header: "E-posta", cell: (row) => <span className="text-muted-foreground">{row.email}</span> },
          {
            header: "Rol / etkinlik",
            cell: (row) => (
              <div className="flex flex-wrap gap-1">
                {row.roles.map((r) => (
                  <Badge key={r.role} tone="primary">
                    {ROLE_LABELS[r.role]}
                  </Badge>
                ))}
                <span className="text-xs text-muted-foreground">{row._count.eventMemberships} etkinlik rolü</span>
              </div>
            ),
          },
          {
            header: "Durum",
            cell: (row) => (
              <div className="flex flex-wrap gap-1">
                <ActiveBadge active={row.isActive} />
                {!row.activated ? <Badge tone="warning">Aktivasyon bekliyor</Badge> : null}
              </div>
            ),
          },
          { header: "Oluşturulma", cell: (row) => formatDate(row.createdAt), className: "hidden md:table-cell" },
        ]}
      />
      <Pagination page={result.page} pageCount={result.pageCount} total={result.total} basePath="/admin/users" searchParams={{ q: filter.q, status: filter.status }} />
    </>
  );
}
