import { Suspense } from "react";
import { connection } from "next/server";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { EventCard } from "@/components/home/event-card";
import { EventStage } from "@/components/home/event-stage";
import { FaqList } from "@/components/home/faq-list";
import { GamesShowcase } from "@/components/home/games-showcase";
import { SponsorsBand } from "@/components/home/sponsors-band";
import { HomeMotion } from "@/components/home/home-motion";
import { Mascot } from "@/components/brand/mascot";
import { getHomePageData, getPublicContact, type PublicEventCard } from "@/modules/events/queries";
import { getLatestPublicGames } from "@/modules/games/queries";
import { getPublicSponsors } from "@/modules/sponsors/queries";
import { EventOverview } from "@/components/event/event-overview";

/*
 * Ana sayfa. İçerik tamamen veritabanından gelir (yalnızca yayındaki ve arşivlenmiş etkinlikler).
 * Öne çıkan etkinlik kuralı: modules/events/public.ts → selectFeaturedEvent.
 * Oyun vitrini yayın onaylı son oyunları gösterir; henüz yoksa ne zaman dolacağını anlatır.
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
  const [{ featured, current, past }, contact, games] = await Promise.all([getHomePageData(now), getPublicContact(), getLatestPublicGames(3)]);
  const sponsors = featured ? await getPublicSponsors(featured.id) : [];

  return (
    <HomeMotion>
      {featured ? <EventOverview event={featured} now={now} /> : <NoEventHero />}
      <div className="camp-event-pair">
      {current.length > 0 ? (
        <EventGridSection id="diger-etkinlikler" title="Yayındaki diğer etkinlikler" events={current} showPhase />
      ) : null}
      {past.length > 0 ? (
        <EventGridSection
          id="gecmis-etkinlikler"
          title="Geçmiş etkinlikler"
          description="Önceki kamplar ve Game Jam'ler, her biri kendi döneminin temasıyla."
          events={past}
        />
      ) : null}
      </div>
      <EventThemeScope theme={featured?.theme}>
        <section aria-labelledby="oyunlar" className="bg-stage py-20 text-stage-foreground" data-reveal>
          <Container><SectionHeader pixel id="oyunlar" title="Oyunlar" /><GamesShowcase games={games} /></Container>
        </section>
        <section aria-labelledby="sponsorlar" className="py-16" data-reveal>
          <Container><SponsorsBand contactEmail={contact?.contactEmail ?? null} sponsors={sponsors} /></Container>
        </section>
      </EventThemeScope>
      {featured && featured.faqs.length > 0 ? (
        <EventThemeScope theme={featured.theme} as="section" aria-labelledby="sss" className="camp-faq-section">
          <Container className="camp-faq-layout">
            <div data-reveal><span className="camp-section-index">Merak ettiklerin</span><SectionHeader pixel id="sss" title="Sıkça sorulan sorular" /><p className="text-muted-foreground">İlk adımı atmadan önce aklındaki sorular.</p><Mascot scale={6} className="camp-faq-mascot mascot-on-page" /></div>
            <div data-reveal><FaqList faqs={featured.faqs} showMascot={false} /></div>
          </Container>
        </EventThemeScope>
      ) : null}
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
        <span className="camp-section-index">{showPhase ? "Üretmeye devam" : "Her kamp, başka bir hikâye"}</span>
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
