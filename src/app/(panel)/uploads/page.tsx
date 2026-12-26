import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { MediaUploadForm } from "@/components/forms/media-forms";
import { requireActor } from "@/lib/authorization";
import { getMyMedia } from "@/modules/media/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Medya paylaş" };
const STATUS = { PENDING: ["Onay bekliyor", "warning"], APPROVED: ["Yayında", "success"], HIDDEN: ["Gizlendi", "neutral"] } as const;

export default async function UploadsPage() {
  const { events, uploads } = await getMyMedia(await requireActor());
  return (
    <>
      <PageHeader title="Medya paylaş" description="Etkinliklerden fotoğraf veya video paylaş. Paylaşımların galeride ve büyük ekran duvarında görünebilir." actions={<Link href="/gallery" className="text-sm underline">Galeriye git</Link>} />
      {events.length ? <section className="mb-10"><MediaUploadForm events={events} /></section> : <p className="mb-10 text-sm text-muted-foreground">Paylaşım yapabileceğin etkin bir etkinlik yok.</p>}
      <h2 className="mb-3 text-lg font-semibold">Paylaşımlarım</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {uploads.map((u) => {
          const [label, tone] = STATUS[u.status];
          return (
            <li key={u.id} className="border bg-card p-3 text-sm">
              <Link href={"/gallery/" + u.id} className="font-semibold underline">{u.caption ?? (u.storageKey ? "Fotoğraf" : "Video")}</Link>
              <p className="text-xs text-muted-foreground">{u.event.name} · {formatDateTime(u.createdAt)} · {u.visibility === "PUBLIC" ? "herkese açık" : "üyelere özel"}</p>
              <Badge tone={tone} className="mt-2">{label}</Badge>
            </li>
          );
        })}
      </ul>
      {!uploads.length ? <p className="text-sm text-muted-foreground">Henüz paylaşım yok.</p> : null}
    </>
  );
}
