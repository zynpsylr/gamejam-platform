import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { z } from "zod";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { MediaCard } from "@/components/media/media-card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { getPublicGallery } from "@/modules/media/queries";

export const metadata = { title: "Galeri", description: "Kamp ve Game Jam etkinliklerinden fotoğraf ve videolar." };
const filterSchema = z.object({ event: z.string().regex(/^[a-z0-9-]{1,120}$/).optional().catch(undefined), album: z.uuid().optional().catch(undefined) });

export default function GalleryPage({ searchParams }: PageProps<"/gallery">) {
  return <Suspense fallback={<LoadingState label="Galeri yükleniyor…" />}><GalleryContent searchParams={searchParams} /></Suspense>;
}

async function GalleryContent({ searchParams }: Pick<PageProps<"/gallery">, "searchParams">) {
  await connection();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filters = filterSchema.parse({ event: one(raw.event), album: one(raw.album) });
  const { items, events, albums } = await getPublicGallery(filters);
  return (
    <section aria-labelledby="galeri" className="camp-event-section">
      <Container>
        <span className="camp-section-index">Anılar</span>
        <SectionHeader pixel id="galeri" title="Galeri" description="Etkinliklerden fotoğraf ve videolar. Katılımcı paylaşımları organizatör onayından sonra yayınlanır." />
        <form method="get" aria-label="Galeri filtresi" className="mb-8 grid gap-3 border-2 border-secondary bg-surface p-4 shadow-pixel-sm md:grid-cols-[1fr_1fr_auto]">
          <div><label htmlFor="event" className="sr-only">Etkinlik</label><Select id="event" name="event" defaultValue={filters.event ?? ""}><option value="">Tüm etkinlikler</option>{events.map((e) => <option key={e.slug} value={e.slug}>{e.name}</option>)}</Select></div>
          <div><label htmlFor="album" className="sr-only">Albüm</label><Select id="album" name="album" defaultValue={filters.album ?? ""} disabled={!albums.length}><option value="">{albums.length ? "Tüm albümler" : "Önce etkinlik seçin"}</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</Select></div>
          <Button type="submit" variant="secondary">Filtrele</Button>
        </form>
        {items.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map((i) => <MediaCard key={i.id} item={i} />)}</ul> : (
          <div className="border-2 border-dashed border-secondary p-10 text-center">
            <p className="font-display text-2xl">Henüz paylaşılmış içerik yok.</p>
            {filters.event ? <Link href="/gallery" className="mt-3 inline-block text-sm text-link underline">Filtreleri temizle</Link> : null}
          </div>
        )}
      </Container>
    </section>
  );
}
