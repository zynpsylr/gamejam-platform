import { Suspense } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { PhaseBadge } from "@/components/shared/status-badge";
import { EmptyState, LoadingState } from "@/components/shared/states";
import { listPublishedEvents } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

async function PublishedEvents() {
  const events = await listPublishedEvents();
  if (events.length === 0) {
    return <EmptyState title="Yayında etkinlik yok" description="Yeni kamp ve game jam etkinlikleri duyurulduğunda burada görünecek." />;
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {events.map((event) => (
        <li
          key={event.id}
          className="relative overflow-hidden rounded-lg border bg-card p-5 pl-6"
          style={{ ["--event-primary" as string]: event.theme?.primaryColor ?? "var(--primary)" }}
        >
          <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-[var(--event-primary)]" />
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-semibold">{event.name}</h3>
            <PhaseBadge phase={event.phase} />
          </div>
          {event.summary ? <p className="mt-2 text-sm text-muted-foreground">{event.summary}</p> : null}
          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <div className="flex items-center gap-1.5">
              <dt>
                <CalendarDays aria-label="Tarih" className="size-4 text-muted-foreground" />
              </dt>
              <dd>
                {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
              </dd>
            </div>
            {event.location ? (
              <div className="flex items-center gap-1.5">
                <dt>
                  <MapPin aria-label="Konum" className="size-4 text-muted-foreground" />
                </dt>
                <dd>{event.location}</dd>
              </div>
            ) : null}
          </dl>
        </li>
      ))}
    </ul>
  );
}

/** Pixel ızgarası: oyun motorlarındaki tile editörünü andıran kapak motifi. */
function TileField() {
  const cells = Array.from({ length: 96 }, (_, i) => i);
  const lit = new Set([5, 6, 17, 18, 19, 30, 41, 42, 52, 53, 54, 63, 64, 75, 86, 87, 88]);
  const accent = new Set([18, 53, 87]);
  return (
    <div aria-hidden className="grid grid-cols-12 gap-1 opacity-90">
      {cells.map((i) => (
        <span
          key={i}
          className={
            accent.has(i) ? "aspect-square rounded-[3px] bg-accent" : lit.has(i) ? "aspect-square rounded-[3px] bg-primary" : "aspect-square rounded-[3px] bg-foreground/[0.06]"
          }
        />
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <main>
      <section className="border-b">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <h1 className="text-4xl font-bold leading-[1.05] sm:text-6xl">
              Fikirden oynanabilir oyuna,
              <br />
              birlikte.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Balıkesir Üniversitesi Oyun Geliştirme Kampı: eğitimlerle başlayan, takımlarla süren ve Game Jam ile biten bir üretim süreci.
            </p>
          </div>
          <TileField />
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="mb-6 text-2xl font-semibold">Etkinlikler</h2>
        <Suspense fallback={<LoadingState />}>
          <PublishedEvents />
        </Suspense>
      </section>
    </main>
  );
}
