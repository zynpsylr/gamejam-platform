import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { PhaseBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/config/roles";
import { requireActor } from "@/lib/authorization";
import { listMyMemberships } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Panelim" };

export default async function DashboardPage() {
  const actor = await requireActor();
  const memberships = await listMyMemberships(actor);

  // Aynı etkinlikteki rolleri tek satırda topla.
  const byEvent = new Map<string, { event: (typeof memberships)[number]["event"]; roles: string[] }>();
  for (const m of memberships) {
    const entry = byEvent.get(m.event.id) ?? { event: m.event, roles: [] };
    entry.roles.push(ROLE_LABELS[m.role]);
    byEvent.set(m.event.id, entry);
  }

  return (
    <>
      <PageHeader title={`Merhaba, ${actor.name.split(" ")[0]}`} description="Yer aldığın etkinlikler ve bu etkinliklerdeki rollerin." />
      {byEvent.size === 0 ? (
        <EmptyState title="Henüz bir etkinliğe atanmadın" description="Bir etkinliğe eklendiğinde rolün ve etkinliğin aşaması burada görünecek." />
      ) : (
        <ul className="grid gap-3">
          {[...byEvent.values()].map(({ event, roles }) => (
            <li key={event.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {event.name} <span className="text-muted-foreground">({event.year})</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {roles.map((role) => (
                  <Badge key={role}>{role}</Badge>
                ))}
                <PhaseBadge phase={event.phase} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
