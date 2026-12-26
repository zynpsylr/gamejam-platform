import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { CommentForm, HideCommentButton, LikeButton, RemoveTagButton, RemoveTeamTagButton, ReportForm, TagForm, TeamTagForm } from "@/components/forms/media-forms";
import { getCurrentActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { embedVideoUrl } from "@/modules/games/schemas";
import { getMediaItem } from "@/modules/media/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Galeri" };

export default function MediaItemPage({ params }: PageProps<"/gallery/[id]">) {
  return <Suspense fallback={<LoadingState label="İçerik yükleniyor…" />}><MediaItemContent params={params} /></Suspense>;
}

async function MediaItemContent({ params }: Pick<PageProps<"/gallery/[id]">, "params">) {
  await connection();
  const id = uuidParamOr404((await params).id);
  const data = await or404(getMediaItem(await getCurrentActor(), id));
  const { item } = data;
  const video = embedVideoUrl(item.videoUrl);
  return (
    <article className="py-10">
      <Container>
        <p className="mb-3 text-sm"><Link href="/gallery" className="underline">Galeri</Link> · <Link href={"/events/" + item.event.slug} className="underline">{item.event.name}</Link>{item.album ? " · " + item.album.title : ""}</p>
        {item.status !== "APPROVED" ? <Badge tone="warning" className="mb-3">{item.status === "PENDING" ? "Onay bekliyor" : "Gizlendi"}</Badge> : null}
        <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
          <div>
            {item.storageKey ? (
              // eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası
              <img src={`/media/items/${item.id}`} alt={item.caption ?? "Etkinlik fotoğrafı"} className="w-full border-2 border-foreground" />
            ) : video ? <iframe src={video} title={item.caption ?? "Etkinlik videosu"} className="aspect-video w-full border-2 border-foreground" sandbox="allow-scripts allow-same-origin allow-presentation" allow="fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" /> : null}
            {item.caption ? <p className="mt-3 text-lg">{item.caption}</p> : null}
            <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
          </div>
          <aside className="grid content-start gap-5 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              {data.canInteract ? <LikeButton itemId={item.id} liked={data.likedByMe} count={data.likes} /> : <span>{data.likes} beğeni</span>}
              {!data.loggedIn ? <Link href={"/login?next=/gallery/" + item.id} className="underline">Beğenmek ve yorum yapmak için giriş yapın</Link> : null}
            </div>
            <section aria-labelledby="etiketler">
              <h2 id="etiketler" className="mb-1 font-semibold">Etiketlenenler</h2>
              {data.teamTags.length ? <ul className="mb-1 grid gap-1">{data.teamTags.map((t) => <li key={t.id} className="flex items-center justify-between gap-2"><span>{t.name} <span className="text-muted-foreground">(takım)</span></span>{t.canRemove ? <RemoveTeamTagButton itemId={item.id} teamId={t.id} /> : null}</li>)}</ul> : null}
              {data.tags.length ? <ul className="grid gap-1">{data.tags.map((t) => <li key={t.id} className="flex items-center justify-between gap-2">{t.name}{data.actorId && (data.canTag || t.id === data.actorId) ? <RemoveTagButton itemId={item.id} userId={t.id} label={t.id === data.actorId ? "Etiketimi kaldır" : "Kaldır"} /> : null}</li>)}</ul> : data.teamTags.length ? null : <p className="text-muted-foreground">Kimse etiketlenmedi.</p>}
              {data.canTag && data.members.length ? <div className="mt-2"><TagForm itemId={item.id} members={data.members} /></div> : null}
              {data.teams.length ? <div className="mt-2"><TeamTagForm itemId={item.id} teams={data.teams} /></div> : null}
            </section>
            <section aria-labelledby="yorumlar">
              <h2 id="yorumlar" className="mb-2 font-semibold">Yorumlar ({data.comments.filter((c) => !c.isHidden).length})</h2>
              <ul className="mb-3 grid gap-2">
                {data.comments.map((c) => (
                  <li key={c.id} className={"border p-3 " + (c.isHidden ? "opacity-60" : "")}>
                    <p className="text-xs text-muted-foreground">{c.author?.name ?? "—"} · {formatDateTime(c.createdAt)}{c.isHidden ? " · gizli" : ""}</p>
                    <p className="whitespace-pre-line">{c.body}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      {!c.isHidden && data.actorId && (data.isOrganizer || c.author?.id === data.actorId) ? <HideCommentButton itemId={item.id} commentId={c.id} /> : null}
                      {!c.isHidden && data.actorId && c.author?.id !== data.actorId ? <ReportForm itemId={item.id} commentId={c.id} label="Yorumu bildir" /> : null}
                    </div>
                  </li>
                ))}
              </ul>
              {data.canInteract ? <CommentForm itemId={item.id} /> : null}
            </section>
            {data.actorId ? <ReportForm itemId={item.id} /> : null}
          </aside>
        </div>
      </Container>
    </article>
  );
}
