import Link from "next/link";
import { Heart, MessageSquare, PlayCircle } from "lucide-react";

export type MediaCardData = { id: string; storageKey: string | null; videoUrl: string | null; caption: string | null; event: { name: string }; album: { title: string } | null; _count: { likes: number; comments: number } };

export function MediaCard({ item }: { item: MediaCardData }) {
  return (
    <li className="group border-2 border-foreground bg-card">
      <Link href={"/gallery/" + item.id} className="block focus-visible:outline-2">
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-stage text-stage-foreground">
          {item.storageKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası
            <img src={`/media/items/${item.id}`} alt={item.caption ?? "Etkinlik fotoğrafı"} className="size-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
          ) : <PlayCircle aria-label="Video" className="size-14" />}
        </div>
        <div className="p-3 text-sm">
          {item.caption ? <p className="line-clamp-2">{item.caption}</p> : null}
          <p className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
            <span>{item.event.name}{item.album ? " · " + item.album.title : ""}</span>
            <span className="ml-auto inline-flex items-center gap-1"><Heart aria-hidden className="size-3" />{item._count.likes}</span>
            <span className="inline-flex items-center gap-1"><MessageSquare aria-hidden className="size-3" />{item._count.comments}</span>
          </p>
        </div>
      </Link>
    </li>
  );
}
