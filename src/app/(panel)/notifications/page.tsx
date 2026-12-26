import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { MarkAllReadButton, MarkReadButton } from "@/components/forms/announcement-forms";
import { requireActor } from "@/lib/authorization";
import { getMyInbox } from "@/modules/announcements/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Bildirimler" };

export default async function NotificationsPage() {
  const { notifications, unread, announcements } = await getMyInbox(await requireActor());
  return (
    <>
      <PageHeader title="Bildirimler" description={unread ? `${unread} okunmamış bildirim` : "Okunmamış bildirim yok."} actions={unread ? <MarkAllReadButton /> : null} />
      {announcements.length ? (
        <section aria-labelledby="duyurular" className="mb-10">
          <h2 id="duyurular" className="mb-3 text-lg font-semibold">Duyurular</h2>
          <ul className="grid gap-3">
            {announcements.map((a) => (
              <li key={a.id} className="border bg-card p-4 text-sm">
                <p className="font-semibold">{a.pinned ? "📌 " : ""}{a.title}</p>
                <p className="text-xs text-muted-foreground">{a.event.name} · {formatDateTime(a.publishedAt)}</p>
                <p className="mt-2 whitespace-pre-line">{a.body}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="bildirimler">
        <h2 id="bildirimler" className="mb-3 text-lg font-semibold">Bildirimler</h2>
        <ul className="grid gap-2">
          {notifications.map((n) => (
            <li key={n.id} className={"border p-4 text-sm " + (n.readAt ? "bg-background" : "bg-card border-primary")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold">{n.link ? <Link href={n.link} className="underline">{n.title}</Link> : n.title}</p>
                {!n.readAt ? <MarkReadButton id={n.id} /> : null}
              </div>
              <p className="text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
              <p className="mt-1 whitespace-pre-line">{n.body}</p>
            </li>
          ))}
        </ul>
        {!notifications.length ? <p className="text-sm text-muted-foreground">Henüz bildirim yok.</p> : null}
      </section>
    </>
  );
}
