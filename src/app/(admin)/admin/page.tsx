import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PhaseBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { requireActor, isSystemAdmin } from "@/lib/authorization";
import { getAdminOverview } from "@/modules/events/queries";
import { formatCurrency, formatDate, formatNumber } from "@/utils/format";
import { getEventReport } from "@/modules/reports/queries";

export const metadata: Metadata = { title: "Yönetim" };

export default async function AdminHomePage() {
  const actor = await requireActor();
  const overview = await getAdminOverview(actor);
  const reports = await Promise.all(overview.upcoming.slice(0, 3).map((e) => getEventReport(actor, e.id)));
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
      <dl className="tone-cycle mb-8 grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-4 sm:divide-y-0">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="border-t-4 border-t-tone p-4 transition-colors hover:bg-muted">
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
              <Link href={`/admin/events/${event.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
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
      {reports.length ? (
        <section aria-labelledby="surec-ozeti" className="mt-10">
          <h2 id="surec-ozeti" className="mb-3 text-lg font-semibold">Süreç özeti</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            {reports.map((r) => (
              <div key={r.event.id} className="border bg-card p-4 text-sm">
                <p className="mb-2 font-semibold">{r.event.name}</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {([
                    ["Başvuru / kabul", `${r.applications.total} / ${r.applications.accepted}`],
                    ["Eğitim saati", r.training.hours.toLocaleString("tr-TR")],
                    ["Ortalama devam", r.training.averageAttendance === null ? "—" : `%${r.training.averageAttendance}`],
                    ["Takım / teslim", `${r.teams.count} / ${r.games.submitted}`],
                    ["Jüri", r.jury.completion === null ? "—" : `%${r.jury.completion}`],
                    ["Bakiye", formatCurrency(r.budget.balance)],
                  ] as const).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>)}
                </dl>
                <Link href={`/admin/events/${r.event.id}/reports`} className="mt-3 inline-block underline">Ayrıntılı rapor</Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
