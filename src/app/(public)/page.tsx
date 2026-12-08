import { Suspense } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { PhaseBadge } from "@/components/shared/status-badge";
import { EmptyState, LoadingState } from "@/components/shared/states";
import { Card } from "@/components/ui/card";
import { listPublishedEvents } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

/*
 * Not: Bu sayfa Aşama 2.1'de yalnızca public layout'u doğrulamak için yeni tasarım token'larıyla düzenlendi.
 * Ana sayfanın nihai içeriği ayrı gereksinimlerle geliştirilecek.
 */

async function PublishedEvents() {
  const events = await listPublishedEvents();
  if (events.length === 0) {
    return <EmptyState title="Yayında etkinlik yok" description="Yeni kamp ve game jam etkinlikleri duyurulduğunda burada görünecek." />;
  }
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {events.map((event) => (
        <li key={event.id}>
          <Card variant="pixel" className="h-full p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-semibold">{event.name}</h3>
              <PhaseBadge phase={event.phase} />
            </div>
            {event.summary ? <p className="mt-2 text-sm text-muted-foreground">{event.summary}</p> : null}
            <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <div className="flex items-center gap-1.5">
                <dt>
                  <CalendarDays aria-label="Tarih" className="size-4 text-link" />
                </dt>
                <dd>
                  {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
                </dd>
              </div>
              {event.location ? (
                <div className="flex items-center gap-1.5">
                  <dt>
                    <MapPin aria-label="Konum" className="size-4 text-link" />
                  </dt>
                  <dd>{event.location}</dd>
                </div>
              ) : null}
            </dl>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** Kapak motifi: piksel karo alanı üzerinde maskot. Karolar oyun motorlarının tile editörünü andırır. */
function HeroArt() {
  const cols = 12;
  const rows = 8;
  const lit = new Set([3, 4, 15, 16, 17, 40, 41, 52, 53, 54, 66, 78, 79, 80, 90, 91]);
  const accent = new Set([16, 53, 79]);
  return (
    <div className="relative">
      <div aria-hidden className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols * rows }, (_, i) => (
          <span
            key={i}
            className={accent.has(i) ? "aspect-square bg-accent" : lit.has(i) ? "aspect-square bg-primary/80" : "aspect-square bg-secondary/25"}
          />
        ))}
      </div>
      <div className="absolute bottom-[12%] left-[16%] text-mascot">
        <Mascot scale={8} className="mascot-on-page" />
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main>
      <section className="border-b">
        <Container className="grid items-center gap-12 py-16 md:grid-cols-[1.15fr_1fr] md:py-24">
          <div>
            <h1 className="font-display text-4xl font-semibold leading-[1.05] sm:text-6xl">
              Fikirden oynanabilir oyuna, birlikte.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Balıkesir Üniversitesi Oyun Geliştirme Kampı: eğitimlerle başlayan, takımlarla süren ve Game Jam ile biten bir üretim süreci.
            </p>
          </div>
          <HeroArt />
        </Container>
      </section>
      <section className="py-16">
        <Container>
          <SectionHeader title="Etkinlikler" />
          <Suspense fallback={<LoadingState />}>
            <PublishedEvents />
          </Suspense>
        </Container>
      </section>
    </main>
  );
}
