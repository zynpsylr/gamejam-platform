import { Suspense } from "react";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { EventCard } from "@/components/home/event-card";
import { EventStage } from "@/components/home/event-stage";
import { GamesShowcase } from "@/components/home/games-showcase";
import { SponsorsBand } from "@/components/home/sponsors-band";
import { HomeMotion } from "@/components/home/home-motion";
import { getHomePageData, getPublicContact, type PublicEventCard } from "@/modules/events/queries";
import { getLatestPastGames } from "@/modules/games/queries";
import { getPublicSponsors } from "@/modules/sponsors/queries";
import { EventFaqSection } from "@/components/event/event-faq-section";
import { EventOverview } from "@/components/event/event-overview";

/*
 * Ana sayfa. İçerik tamamen veritabanından gelir (yalnızca yayındaki ve arşivlenmiş etkinlikler).
 * Bölüm sırası ve görünürlüğü öne çıkan etkinliğin tema ayarından gelir (config/home-sections.ts).
 * Öne çıkan etkinlik kuralı: modules/events/public.ts → selectFeaturedEvent.
 * Oyun vitrini geçmiş etkinliklerin yayın onaylı son oyunlarını gösterir; henüz yoksa ne zaman dolacağını anlatır.
 */

export default function HomePage() {
  return (
    <Suspense fallback={<LoadingState label="Etkinlik bilgileri yükleniyor…" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const now = new Date();
  const [{ featured, current, past }, contact, games] = await Promise.all([getHomePageData(now), getPublicContact(), getLatestPastGames(3, now)]);
  const sponsors = featured ? await getPublicSponsors(featured.id) : [];

  const slots = {
    EVENTS: current.length || past.length ? (
      <div className="camp-event-pair">
        {current.length > 0 ? <EventGridSection id="diger-etkinlikler" title="Devam eden ve yaklaşan etkinlikler" events={current} showPhase /> : null}
        {past.length > 0 ? (
          <EventGridSection
            id="gecmis-etkinlikler"
            title="Geçmiş etkinlikler"
            description="Önceki kamplar ve Game Jam'ler, her biri kendi döneminin temasıyla."
            events={past}
          />
        ) : null}
      </div>
    ) : null,
    GAMES: (
      <EventThemeScope theme={featured?.theme}>
        <section aria-labelledby="oyunlar" className="night camp-arcade" data-reveal>
          <Container>{games.length ? <SectionHeader pixel id="oyunlar" title="Geçmiş etkinliklerden oyunlar" description="Önceki Game Jam'lerde takımların geliştirdiği oyunlar. Birini seç ve oyna." /> : <SectionHeader pixel id="oyunlar" title="Oyunlar" />}<GamesShowcase games={games} /></Container>
        </section>
      </EventThemeScope>
    ),
    SPONSORS: (
      <EventThemeScope theme={featured?.theme}>
        <section aria-labelledby="sponsorlar" className="py-16" data-reveal>
          <Container><SponsorsBand contactEmail={contact?.contactEmail ?? null} sponsors={sponsors} /></Container>
        </section>
      </EventThemeScope>
    ),
    FAQ: featured ? <EventFaqSection theme={featured.theme} faqs={featured.faqs} /> : null,
  };

  return (
    <HomeMotion>
      {featured ? <EventOverview event={featured} now={now} slots={slots} /> : <><NoEventHero />{slots.EVENTS}{slots.GAMES}{slots.SPONSORS}</>}
    </HomeMotion>
  );
}

function EventGridSection({
  id,
  title,
  description,
  events,
  showPhase = false,
}: {
  id: string;
  title: string;
  description?: string;
  events: PublicEventCard[];
  showPhase?: boolean;
}) {
  return (
    <section aria-labelledby={id} className="camp-event-section" data-reveal>
      <Container>
        <SectionHeader pixel id={id} title={title} description={description} />
        <ul className="grid gap-6">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard event={event} status={showPhase ? "current" : "past"} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Yayında hiç etkinlik yokken: marka sahnesi ve açık bir boş durum (uydurma etkinlik bilgisi yok). */
function NoEventHero() {
  return (
    <section aria-labelledby="hero-title" className="camp-hero camp-empty-hero">
      <EventStage label="Yeni etkinliği bekleyen piksel kampüs ve beyaz dinozor" />
      <Container className="camp-hero-content">
        <div>
          <h1 id="hero-title" className="camp-hero-title">
            Yeni etkinlik yakında
          </h1>
          <p className="camp-hero-summary">
            Şu anda yayında bir kamp ya da Game Jam yok. Bir sonraki etkinlik duyurulduğunda tarihleri, başvuru bilgileri ve
            programı burada yer alacak.
          </p>
        </div>
      </Container>
    </section>
  );
}
