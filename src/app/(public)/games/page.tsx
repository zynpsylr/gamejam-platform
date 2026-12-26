import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { z } from "zod";
import { Search } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { Pagination } from "@/components/shared/pagination";
import { GameCard } from "@/components/game/game-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getPublicGames } from "@/modules/games/queries";

export const metadata = { title: "Oyunlar", description: "Game Jam takımlarının geliştirdiği, tarayıcıda oynanabilen oyunlar." };

const filterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  event: z.string().regex(/^[a-z0-9-]{1,120}$/).optional().catch(undefined),
  engine: z.string().trim().max(60).optional().catch(undefined),
  genre: z.string().trim().max(40).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
});

export default function GamesPage({ searchParams }: PageProps<"/games">) {
  return (
    <Suspense fallback={<LoadingState label="Oyunlar yükleniyor…" />}>
      <GamesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function GamesContent({ searchParams }: Pick<PageProps<"/games">, "searchParams">) {
  await connection();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filters = filterSchema.parse({ q: one(raw.q), event: one(raw.event), engine: one(raw.engine), genre: one(raw.genre), page: one(raw.page) });
  const { games, events, engines, genres, total, page, pageCount } = await getPublicGames(filters);
  const filtered = !!(filters.q || filters.event || filters.engine || filters.genre);
  return (
    <section aria-labelledby="oyunlar" className="camp-event-section">
      <Container>
        <span className="camp-section-index">Game Jam vitrini</span>
        <SectionHeader pixel id="oyunlar" title="Oyunlar" description="Takımların Game Jam'de geliştirdiği oyunlar. Yalnızca organizatörün yayın onayı verdiği oyunlar burada listelenir." />
        <form method="get" role="search" aria-label="Oyun ara" className="mb-8 grid gap-3 border-2 border-secondary bg-surface p-4 shadow-pixel-sm sm:grid-cols-2 lg:grid-cols-[1fr_13rem_10rem_10rem_auto]">
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <label htmlFor="q" className="sr-only">Oyun ara</label>
            <Input id="q" name="q" defaultValue={filters.q} placeholder="Oyun veya takım adı…" className="pl-9" maxLength={100} />
          </div>
          <div>
            <label htmlFor="event" className="sr-only">Etkinlik</label>
            <Select id="event" name="event" defaultValue={filters.event ?? ""}>
              <option value="">Tüm etkinlikler</option>
              {events.map((e) => <option key={e.slug} value={e.slug}>{e.name}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="engine" className="sr-only">Oyun motoru</label>
            <Select id="engine" name="engine" defaultValue={filters.engine ?? ""}>
              <option value="">Tüm motorlar</option>
              {engines.map((e) => <option key={e} value={e}>{e}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="genre" className="sr-only">Oyun türü</label>
            <Select id="genre" name="genre" defaultValue={filters.genre ?? ""}>
              <option value="">Tüm türler</option>
              {genres.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
          </div>
          <Button type="submit" variant="secondary">Filtrele</Button>
        </form>
        {games.length ? (
          <>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{games.map((g) => <GameCard key={g.id} game={g} />)}</ul>
            <Pagination page={page} pageCount={pageCount} total={total} basePath="/games" searchParams={{ q: filters.q, event: filters.event, engine: filters.engine, genre: filters.genre }} />
          </>
        ) : (
          <div className="border-2 border-dashed border-secondary p-10 text-center">
            <p className="font-display text-2xl">{filtered ? "Aramana uyan oyun yok." : "Henüz yayınlanmış oyun yok."}</p>
            {filtered ? <Link href="/games" className="mt-3 inline-block text-sm text-link underline">Filtreleri temizle</Link> : <p className="mt-2 text-sm text-muted-foreground">Oyunlar Game Jam teslimlerinden sonra, organizatör onayıyla burada yayınlanır.</p>}
          </div>
        )}
      </Container>
    </section>
  );
}
