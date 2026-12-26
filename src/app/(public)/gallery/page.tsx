import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { MediaCard } from "@/components/media/media-card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/shared/pagination";
import { getPublicGallery } from "@/modules/media/queries";
import { galleryFilterSchema } from "@/modules/media/schemas";

export const metadata = { title: "Galeri", description: "Kamp ve Game Jam etkinliklerinden fotoğraf ve videolar." };

export default function GalleryPage({ searchParams }: PageProps<"/gallery">) {
  return <Suspense fallback={<LoadingState label="Galeri yükleniyor…" />}><GalleryContent searchParams={searchParams} /></Suspense>;
}

async function GalleryContent({ searchParams }: Pick<PageProps<"/gallery">, "searchParams">) {
  await connection();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filters = galleryFilterSchema.parse({ event: one(raw.event), album: one(raw.album), from: one(raw.from), to: one(raw.to), page: one(raw.page) });
  const { items, events, albums, total, page, pageCount } = await getPublicGallery(filters);
  const filtered = !!(filters.event || filters.album || filters.from || filters.to);
  return (
    <section aria-labelledby="galeri" className="camp-event-section">
      <Container>
        <span className="camp-section-index">Anılar</span>
        <SectionHeader pixel id="galeri" title="Galeri" description="Etkinliklerden fotoğraf ve videolar. Katılımcı paylaşımları organizatör onayından sonra yayınlanır." />
        <form method="get" aria-label="Galeri filtresi" className="mb-8 grid gap-3 border-2 border-secondary bg-surface p-4 shadow-pixel-sm sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto] lg:items-end">
          <div><label htmlFor="event" className="sr-only">Etkinlik</label><Select id="event" name="event" defaultValue={filters.event ?? ""}><option value="">Tüm etkinlikler</option>{events.map((e) => <option key={e.slug} value={e.slug}>{e.name}</option>)}</Select></div>
          <div><label htmlFor="album" className="sr-only">Albüm</label><Select id="album" name="album" defaultValue={filters.album ?? ""} disabled={!albums.length}><option value="">{albums.length ? "Tüm albümler" : "Önce etkinlik seçin"}</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</Select></div>
          <div><label htmlFor="from" className="mb-1 block text-xs text-muted-foreground">Başlangıç tarihi</label><Input id="from" name="from" type="date" defaultValue={filters.from} /></div>
          <div><label htmlFor="to" className="mb-1 block text-xs text-muted-foreground">Bitiş tarihi</label><Input id="to" name="to" type="date" defaultValue={filters.to} /></div>
          <Button type="submit" variant="secondary">Filtrele</Button>
        </form>
        {items.length ? (
          <>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map((i) => <MediaCard key={i.id} item={i} />)}</ul>
            <Pagination page={page} pageCount={pageCount} total={total} basePath="/gallery" searchParams={{ event: filters.event, album: filters.album, from: filters.from, to: filters.to }} />
          </>
        ) : (
          <div className="border-2 border-dashed border-secondary p-10 text-center">
            <p className="font-display text-2xl">{filtered ? "Bu filtreye uyan içerik yok." : "Henüz paylaşılmış içerik yok."}</p>
            {filtered ? <Link href="/gallery" className="mt-3 inline-block text-sm text-link underline">Filtreleri temizle</Link> : null}
          </div>
        )}
      </Container>
    </section>
  );
}
