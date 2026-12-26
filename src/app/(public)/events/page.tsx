import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { Pagination } from "@/components/shared/pagination";
import { EventCard } from "@/components/home/event-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { isPastEvent } from "@/modules/events/public";
import { listPublicEvents } from "@/modules/events/queries";
import { publicEventFilterSchema } from "@/modules/events/schemas";

export const metadata = { title: "Etkinlikler ve arşiv", description: "Oyun Geliştirme Kampı ve Game Jam etkinlikleri: yayındaki ve geçmiş etkinlikler." };

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <Suspense fallback={<LoadingState label="Etkinlikler yükleniyor…" />}>
      <EventsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function EventsContent({ searchParams }: Pick<PageProps<"/events">, "searchParams">) {
  await connection();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter = publicEventFilterSchema.parse({ q: one(raw.q) || undefined, year: one(raw.year) || undefined, when: one(raw.when) || undefined, page: one(raw.page) });
  const now = new Date();
  const { rows, total, page, pageCount, years } = await listPublicEvents(filter, now);
  const filtered = !!(filter.q || filter.year || filter.when);
  return (
    <section aria-labelledby="etkinlikler" className="camp-event-section">
      <Container>
        <span className="camp-section-index">Her kamp, başka bir hikâye</span>
        <SectionHeader pixel id="etkinlikler" title="Etkinlikler ve arşiv" description="Devam eden ve yaklaşan kamplar, Game Jam'ler ve geçmiş etkinlikler, her biri kendi temasıyla." />
        <form method="get" role="search" aria-label="Etkinlik ara" className="mb-8 grid gap-3 border-2 border-secondary bg-surface p-4 shadow-pixel-sm md:grid-cols-[1fr_10rem_12rem_auto]">
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <label htmlFor="q" className="sr-only">Etkinlik ara</label>
            <Input id="q" name="q" defaultValue={filter.q} placeholder="Etkinlik adı, konum…" className="pl-9" maxLength={100} />
          </div>
          <div>
            <label htmlFor="year" className="sr-only">Yıl</label>
            <Select id="year" name="year" defaultValue={filter.year ? String(filter.year) : ""}>
              <option value="">Tüm yıllar</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="when" className="sr-only">Durum</label>
            <Select id="when" name="when" defaultValue={filter.when ?? ""}>
              <option value="">Tüm etkinlikler</option>
              <option value="current">Aktif ve yaklaşan</option>
              <option value="past">Geçmiş etkinlikler</option>
            </Select>
          </div>
          <Button type="submit" variant="secondary">Filtrele</Button>
        </form>
        {rows.length ? (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((event) => (
              <li key={event.id}>
                <EventCard event={event} status={isPastEvent(event, now) ? "past" : "current"} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="border-2 border-dashed border-secondary p-10 text-center">
            <p className="font-display text-2xl">{filtered ? "Aramana uyan etkinlik yok." : "Henüz duyurulmuş etkinlik yok."}</p>
            {filtered ? <Link href="/events" className="mt-3 inline-block text-sm text-link underline">Filtreleri temizle</Link> : null}
          </div>
        )}
        <Pagination page={page} pageCount={pageCount} total={total} basePath="/events" searchParams={{ q: filter.q, year: filter.year ? String(filter.year) : undefined, when: filter.when }} />
      </Container>
    </section>
  );
}
