import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { AlbumForm, ModerateButtons, ResolveReportButtons } from "@/components/forms/media-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getMediaAdmin } from "@/modules/media/queries";
import { formatBytes, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Medya ve galeri" };

function Thumb({ id, storageKey, caption }: { id: string; storageKey: string | null; caption: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası
  return storageKey ? <img src={`/media/items/${id}`} alt={caption ?? "Fotoğraf"} className="aspect-[4/3] w-full border object-cover" /> : <p className="flex aspect-[4/3] items-center justify-center border bg-muted text-xs">Video</p>;
}

export default async function MediaAdminPage({ params }: PageProps<"/admin/events/[id]/media">) {
  const id = uuidParamOr404((await params).id);
  const { event, albums, pending, reports, recent, storage } = await or404(getMediaAdmin(await requireActor(), id));
  const archived = event.publishStatus === "ARCHIVED";
  return (
    <>
      <PageHeader title="Medya ve galeri" description={event.name} actions={<><Link href={`/events/${event.slug}/wall`} className="text-sm underline" target="_blank">Paylaşım duvarını aç</Link><Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link></>} />
      <p className="mb-8 text-sm text-muted-foreground">Fotoğraf depolaması: <strong className="text-foreground">{formatBytes(storage.usedBytes)}</strong> / {formatBytes(storage.quotaBytes)}. Kota, etkinlik ayarlarından değiştirilir; dolunca yeni fotoğraf yüklenemez.</p>
      <section aria-labelledby="bekleyen" className="mb-10">
        <h2 id="bekleyen" className="mb-3 text-lg font-semibold">Onay bekleyenler ({pending.length})</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pending.map((m) => (
            <li key={m.id} className="border bg-card p-3 text-sm">
              <Thumb id={m.id} storageKey={m.storageKey} caption={m.caption} />
              <p className="mt-2">{m.caption ?? "—"}</p>
              <p className="text-xs text-muted-foreground">{m.uploader?.name ?? "—"} · {formatDateTime(m.createdAt)} · {m.visibility === "PUBLIC" ? "herkese açık" : "üyelere özel"}{m.album ? " · " + m.album.title : ""}</p>
              <div className="mt-2"><ModerateButtons eventId={id} itemId={m.id} status={m.status} showOnWall={m.showOnWall} /></div>
            </li>
          ))}
        </ul>
        {!pending.length ? <p className="text-sm text-muted-foreground">Onay bekleyen içerik yok.</p> : null}
      </section>
      <section aria-labelledby="bildirimler" className="mb-10">
        <h2 id="bildirimler" className="mb-3 text-lg font-semibold">İçerik bildirimleri ({reports.length})</h2>
        <ul className="grid gap-3">
          {reports.map((r) => (
            <li key={r.id} className="border bg-card p-4 text-sm">
              <p><Link href={"/gallery/" + r.item.id} className="font-semibold underline">{r.comment ? "Yorum" : r.item.caption ?? "İçerik"}</Link> · {r.reporter?.name ?? "—"} · {formatDateTime(r.createdAt)}</p>
              {r.comment ? <p className="mt-1 italic">“{r.comment.body}”</p> : null}
              <p className="mt-1">Neden: {r.reason}</p>
              <div className="mt-2"><ResolveReportButtons eventId={id} reportId={r.id} /></div>
            </li>
          ))}
        </ul>
        {!reports.length ? <p className="text-sm text-muted-foreground">Açık bildirim yok.</p> : null}
      </section>
      <section aria-labelledby="albumler" className="mb-10">
        <h2 id="albumler" className="mb-3 text-lg font-semibold">Albümler</h2>
        <div className="grid gap-3">
          {albums.map((a) => <div key={a.id}><AlbumForm eventId={id} album={a} disabled={archived} /><p className="mt-1 text-xs text-muted-foreground">{a._count.items} içerik</p></div>)}
          <AlbumForm eventId={id} disabled={archived} />
        </div>
      </section>
      <section aria-labelledby="son" className="mb-10">
        <h2 id="son" className="mb-3 text-lg font-semibold">Son içerikler</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {recent.map((m) => (
            <li key={m.id} className="border bg-card p-3 text-sm">
              <Thumb id={m.id} storageKey={m.storageKey} caption={m.caption} />
              <p className="mt-2 flex items-center gap-2"><Badge tone={m.status === "APPROVED" ? "success" : "neutral"}>{m.status === "APPROVED" ? "Yayında" : "Gizli"}</Badge>{m.showOnWall && m.status === "APPROVED" ? <Badge>Duvarda</Badge> : null}</p>
              <p className="text-xs text-muted-foreground">{m.uploader?.name ?? "—"}</p>
              <div className="mt-2"><ModerateButtons eventId={id} itemId={m.id} status={m.status} showOnWall={m.showOnWall} /></div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
