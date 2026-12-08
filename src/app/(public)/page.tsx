import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { CalendarDays, Code2, MapPin, PenTool, Send } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { Countdown } from "@/components/home/countdown";
import { EventCard } from "@/components/home/event-card";
import { EventHero } from "@/components/home/event-hero";
import { EventStage } from "@/components/home/event-stage";
import { FaqList } from "@/components/home/faq-list";
import { GamesShowcase } from "@/components/home/games-showcase";
import { SponsorsBand } from "@/components/home/sponsors-band";
import { JourneyMap } from "@/components/home/journey-map";
import { TeamGrid } from "@/components/home/team-grid";
import { HomeMotion } from "@/components/home/home-motion";
import { Mascot } from "@/components/brand/mascot";
import { FEATURES } from "@/config/features";
import { getApplicationCta, getCountdownTarget } from "@/modules/events/public";
import { getHomePageData, getPublicContact, type FeaturedEvent, type PublicEventCard } from "@/modules/events/queries";
import { formatDate, formatDateTime, formatNumber } from "@/utils/format";

/*
 * Ana sayfa. İçerik tamamen veritabanından gelir (yalnızca yayındaki ve arşivlenmiş etkinlikler).
 * Öne çıkan etkinlik kuralı: modules/events/public.ts → selectFeaturedEvent.
 * Oyun ve sponsor bölümleri, ilgili modüller (Aşama 4 ve 6) gerçek veri üretene kadar çizilmez.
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
  const [{ featured, current, past }, contact] = await Promise.all([getHomePageData(now), getPublicContact()]);

  return (
    <HomeMotion>
      {featured ? <FeaturedSections event={featured} now={now} /> : <NoEventHero />}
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
          <Container><SectionHeader pixel id="oyunlar" title="Oyunlar" /><GamesShowcase /></Container>
        </section>
        <section aria-labelledby="sponsorlar" className="py-16" data-reveal>
          <Container><SponsorsBand contactEmail={contact?.contactEmail ?? null} /></Container>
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

function FeaturedSections({ event, now }: { event: FeaturedEvent; now: Date }) {
  const cta = getApplicationCta(event, now, FEATURES.applications && !!event.applicationSettings?.isEnabled);
  const countdown = getCountdownTarget(event, now);
  return (
    <EventThemeScope theme={event.theme}>
      <EventHero event={event} cta={cta} />

      <nav aria-label="Etkinlik bölümleri" className="camp-section-nav">
        <Container className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
          <a href="#etkinlik-hakkinda">Kamp hakkında</a>
          <a href="#yol-haritasi">Yol haritası</a>
          {event.memberships.length > 0 ? <a href="#ekip">Ekip</a> : null}
          {event.faqs.length > 0 ? <a href="#sss">Sık sorulanlar</a> : null}
        </Container>
      </nav>

      {countdown ? (
        <section aria-label="Geri sayım" className="camp-countdown-section">
          <Container>
            <Countdown targetIso={countdown.at.toISOString()} fromIso={countdown.from?.toISOString() ?? null} periodLabel={countdown.periodLabel} label={countdown.label} targetText={formatDateTime(countdown.at)} />
          </Container>
        </section>
      ) : null}

      <section id="etkinlik-hakkinda" aria-labelledby="etkinlik-hakkinda-baslik" className="camp-about scroll-mt-20">
        <Container className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <div data-reveal>
            <span className="camp-section-index">Fikirden ilk oynanışa</span>
            <h2 id="etkinlik-hakkinda-baslik" className="sr-only">Etkinlik hakkında</h2>
            <p className="camp-section-title">Birlikte öğren.<br /><span className="text-link">Kendi oyununu yap.</span></p>
            <p className="max-w-2xl text-lg leading-relaxed whitespace-pre-line text-foreground/90">
              {event.description ?? event.summary ?? "Etkinlik açıklaması yakında eklenecek."}
            </p>
            <div className="camp-disciplines"><div><Code2 aria-hidden /><h3>Kodla</h3><p>Mekanikleri kur, fikrini oynanabilir hâle getir.</p></div><div><PenTool aria-hidden /><h3>Tasarla</h3><p>Karakterlere, dünyalara ve hikâyelere hayat ver.</p></div></div>
          </div>
          <div data-reveal><EventFacts event={event} /></div>
        </Container>
      </section>

      <section id="yol-haritasi" aria-labelledby="asamalar" className="camp-journey-section">
        <Container>
          <div data-reveal className="camp-section-heading"><span className="camp-section-index">Macera nasıl ilerliyor?</span><SectionHeader pixel id="asamalar" title="Etkinlik aşamaları" /><p className="text-muted-foreground">İlk başvurudan son oynanışa, her adımda birlikte.</p></div>
          <JourneyMap phase={event.phase} />
        </Container>
      </section>

      {event.memberships.length > 0 ? (
        <section aria-labelledby="ekip" className="camp-team-section" data-reveal>
          <Container>
            <span className="camp-section-index">Birlikte üreten insanlar</span>
            <SectionHeader pixel id="ekip" title="Eğitmenler ve organizasyon ekibi" />
            <TeamGrid members={event.memberships} />
          </Container>
        </section>
      ) : null}
    </EventThemeScope>
  );
}

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-4">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center bg-secondary text-secondary-foreground [&_svg]:size-5">
        {icon}
      </span>
      <div>
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 font-semibold">{children}</dd>
      </div>
    </div>
  );
}

function EventFacts({ event }: { event: FeaturedEvent }) {
  return (
    <dl className="camp-event-facts h-fit divide-y border-2 border-secondary bg-surface px-6 shadow-pixel">
      <Fact icon={<CalendarDays />} label="Etkinlik tarihleri">
        {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
      </Fact>
      <Fact icon={<Send />} label="Başvuru dönemi">
        {formatDate(event.applicationOpensAt)} – {formatDate(event.applicationClosesAt)}
      </Fact>
      {event.location ? (
        <Fact icon={<MapPin />} label="Konum">
          {event.location}
        </Fact>
      ) : null}
      {event.settings ? (
        <div className="grid grid-cols-2 gap-4 py-4">
          <Quota icon={<Code2 />} label="Programcı kontenjanı" value={event.settings.programmerQuota} />
          <Quota icon={<PenTool />} label="Tasarımcı kontenjanı" value={event.settings.designerQuota} />
        </div>
      ) : null}
    </dl>
  );
}

function Quota({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4">
        <span aria-hidden className="text-link">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="mt-1 font-display text-4xl font-semibold">{formatNumber(value)}</dd>
    </div>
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
