import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { AnnouncementForm, ArchiveAnnouncementButton, PublishAnnouncementButton } from "@/components/forms/announcement-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getEventAnnouncementsAdmin } from "@/modules/announcements/queries";
import { AUDIENCE_LABELS } from "@/modules/announcements/schemas";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Duyurular" };
const STATUS = { DRAFT: ["Taslak", "neutral"], SCHEDULED: ["Zamanlandı", "warning"], PUBLISHED: ["Yayında", "success"], ARCHIVED: ["Arşivde", "neutral"] } as const;

export default async function AnnouncementsAdminPage({ params }: PageProps<"/admin/events/[id]/announcements">) {
  const id = uuidParamOr404((await params).id);
  const { event, announcements } = await or404(getEventAnnouncementsAdmin(await requireActor(), id));
  const archived = event.publishStatus === "ARCHIVED";
  return (
    <>
      <PageHeader title="Duyurular" description={event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />
      <p className="mb-4 text-sm text-muted-foreground">Yayınlanan duyuru hedef kitleye uygulama içi bildirim olarak, işaretlerseniz e-postayla da gider. Zamanlanmış duyurular e-posta işçisi tarafından vakti gelince yayınlanır (<code>npm run mail:worker</code>).</p>
      <section className="mb-10"><AnnouncementForm eventId={id} disabled={archived} /></section>
      <ul className="grid gap-4">
        {announcements.map((a) => {
          const [label, tone] = STATUS[a.status];
          return (
            <li key={a.id} className="border bg-card p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{a.pinned ? "📌 " : ""}{a.title} <Badge tone={tone}>{label}</Badge></p>
                <div className="flex gap-2">{(a.status === "DRAFT" || a.status === "SCHEDULED") && !archived ? <PublishAnnouncementButton eventId={id} id={a.id} /> : null}{a.status !== "ARCHIVED" && !archived ? <ArchiveAnnouncementButton eventId={id} id={a.id} /> : null}</div>
              </div>
              <p className="text-muted-foreground">{AUDIENCE_LABELS[a.audience]}{a.sendEmail ? " · e-posta" : ""} · {a.status === "PUBLISHED" ? "yayın " + formatDateTime(a.publishedAt) : a.publishAt ? "planlanan " + formatDateTime(a.publishAt) : "oluşturma " + formatDateTime(a.createdAt)} · {a.createdBy?.name ?? "—"}</p>
              {a.status === "DRAFT" || a.status === "SCHEDULED" ? (
                <details className="mt-2"><summary className="cursor-pointer">Düzenle</summary><div className="mt-2"><AnnouncementForm eventId={id} disabled={archived} announcement={{ id: a.id, title: a.title, body: a.body, audience: a.audience, publishAt: toLocalDateTimeInput(a.publishAt), sendEmail: a.sendEmail, pinned: a.pinned, version: a.version }} /></div></details>
              ) : <p className="mt-2 whitespace-pre-line">{a.body}</p>}
            </li>
          );
        })}
      </ul>
      {!announcements.length ? <p className="text-sm text-muted-foreground">Henüz duyuru yok.</p> : null}
    </>
  );
}
