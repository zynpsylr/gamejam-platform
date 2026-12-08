import type { Metadata } from "next";
import Link from "next/link";
import { UserAdminActions, UserProfileForm } from "@/components/forms/user-detail-forms";
import { PageHeader } from "@/components/shared/page-header";
import { ActiveBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/config/roles";
import { requireActor } from "@/lib/authorization";
import { or404, systemAdminOr404, uuidParamOr404 } from "@/lib/route";
import { getUserDetail } from "@/modules/users/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Kullanıcı" };

export default async function UserDetailPage({ params }: PageProps<"/admin/users/[id]">) {
  const actor = await requireActor();
  systemAdminOr404(actor);
  const id = uuidParamOr404((await params).id);
  const user = await or404(getUserDetail(actor, id));
  const isAdmin = user.roles.some((r) => r.role === "SYSTEM_ADMIN");

  return (
    <>
      <PageHeader
        title={user.name}
        description={user.email}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ActiveBadge active={user.isActive} />
            {user.activated ? <Badge tone="success">Hesap etkin</Badge> : <Badge tone="warning">Aktivasyon bekliyor</Badge>}
            {isAdmin ? <Badge tone="primary">{ROLE_LABELS.SYSTEM_ADMIN}</Badge> : null}
          </div>
        }
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-8">
          <section>
            <h2 className="mb-3 text-lg font-semibold">Bilgiler</h2>
            <UserProfileForm userId={user.id} defaultValues={{ name: user.name }} />
          </section>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Etkinlik rolleri</h2>
            {user.eventMemberships.length === 0 ? (
              <EmptyState title="Etkinlik rolü yok" description="Etkinlik rollerini etkinliğin Ekip sekmesinden atayabilirsiniz." />
            ) : (
              <ul className="divide-y rounded-lg border bg-card">
                {user.eventMemberships.map((m) => (
                  <li key={m.id} className="flex items-center justify-between px-4 py-3">
                    <Link href={`/admin/events/${m.event.id}`} className="hover:underline">
                      {m.event.name} ({m.event.year})
                    </Link>
                    <Badge>{ROLE_LABELS[m.role]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="grid content-start gap-4">
          <UserAdminActions
            userId={user.id}
            isSelf={user.id === actor.id}
            isActive={user.isActive}
            isSystemAdmin={isAdmin}
            activated={user.activated}
          />
          <dl className="grid gap-1 rounded-lg border bg-card p-4 text-sm">
            <dt className="text-muted-foreground">Oluşturulma</dt>
            <dd>{formatDateTime(user.createdAt)}</dd>
            {user.deactivatedAt ? (
              <>
                <dt className="mt-2 text-muted-foreground">Pasifleştirilme</dt>
                <dd>{formatDateTime(user.deactivatedAt)}</dd>
              </>
            ) : null}
          </dl>
        </aside>
      </div>
    </>
  );
}
