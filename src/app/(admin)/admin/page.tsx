import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PhaseBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { requireActor, isSystemAdmin } from "@/lib/authorization";
import { getAdminOverview } from "@/modules/events/queries";
import { formatDate, formatNumber } from "@/utils/format";

export const metadata: Metadata = { title: "Yönetim" };

export default async function AdminHomePage() {
  const actor = await requireActor();
  const overview = await getAdminOverview(actor);
  const stats = [
    { label: "Taslak etkinlik", value: overview.counts.DRAFT, href: "/admin/events?status=DRAFT" },
    { label: "Yayındaki etkinlik", value: overview.counts.PUBLISHED, href: "/admin/events?status=PUBLISHED" },
    { label: "Arşivlenmiş etkinlik", value: overview.counts.ARCHIVED, href: "/admin/events?status=ARCHIVED" },
    ...(overview.userCount !== null ? [{ label: "Aktif kullanıcı", value: overview.userCount, href: "/admin/users?status=active" }] : []),
  ];

  return (
    <>
      <PageHeader
        title="Genel bakış"
        description={isSystemAdmin(actor) ? "Tüm etkinlikler" : "Organizatörü olduğunuz etkinlikler"}
        actions={
          isSystemAdmin(actor) ? (
            <Button asChild>
              <Link href="/admin/events/new">Yeni etkinlik</Link>
            </Button>
          ) : null
        }
      />
      <dl className="mb-8 grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-4 sm:divide-y-0">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="p-4 transition-colors hover:bg-secondary/50">
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 font-display text-3xl font-semibold">{formatNumber(stat.value)}</dd>
          </Link>
        ))}
      </dl>
      <h2 className="mb-3 text-lg font-semibold">Yayındaki etkinlikler</h2>
      {overview.upcoming.length === 0 ? (
        <EmptyState title="Yayında etkinlik yok" />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {overview.upcoming.map((event) => (
            <li key={event.id}>
              <Link href={`/admin/events/${event.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-secondary/40">
                <span>
                  <span className="font-medium">{event.name}</span>
                  <span className="ml-2 text-sm text-muted-foreground">{formatDate(event.startsAt)}</span>
                </span>
                <PhaseBadge phase={event.phase} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
