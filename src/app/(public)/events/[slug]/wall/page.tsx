import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { LoadingState } from "@/components/shared/states";
import { AutoRefresh } from "@/components/media/auto-refresh";
import { or404 } from "@/lib/route";
import { getWall } from "@/modules/media/queries";

export const metadata: Metadata = { title: "Paylaşım duvarı" };

export default function WallPage({ params }: PageProps<"/events/[slug]/wall">) {
  return <Suspense fallback={<LoadingState label="Duvar yükleniyor…" />}><WallContent params={params} /></Suspense>;
}

/** Büyük ekran paylaşım duvarı: onaylı, herkese açık ve duvara izinli fotoğraflar; 20 saniyede bir yenilenir. */
async function WallContent({ params }: Pick<PageProps<"/events/[slug]/wall">, "params">) {
  await connection();
  const { slug } = await params;
  const { event, items } = await or404(getWall(slug));
  return (
    <EventThemeScope theme={event.theme} as="section" aria-labelledby="duvar" className="min-h-screen bg-stage p-6 text-stage-foreground">
      <AutoRefresh seconds={20} />
      <h1 id="duvar" className="mb-6 font-display text-4xl font-semibold">{event.name} · Paylaşım duvarı</h1>
      {items.length ? (
        <ul className="columns-2 gap-4 md:columns-3 xl:columns-4">
          {items.map((i) => (
            <li key={i.id} className="mb-4 break-inside-avoid border-4 border-stage-foreground bg-stage-surface">
              {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
              <img src={`/media/items/${i.id}`} alt={i.caption ?? "Etkinlik fotoğrafı"} className="w-full" />
              {i.caption || i.uploader ? <p className="p-3 text-lg">{i.caption}{i.uploader ? <span className="block text-sm opacity-75">{i.uploader.name}</span> : null}</p> : null}
            </li>
          ))}
        </ul>
      ) : <p className="text-2xl">Paylaşımlar onaylandıkça burada görünecek.</p>}
    </EventThemeScope>
  );
}
