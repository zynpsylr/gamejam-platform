import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { CalendarDays, MapPin, Send } from "lucide-react";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { STEP_ICONS } from "@/components/pixel/sprites";
import { Countdown } from "@/components/home/countdown";
import { EventCard } from "@/components/home/event-card";
import { EventHero } from "@/components/home/event-hero";
import { FaqList } from "@/components/home/faq-list";
import { GamesShowcase } from "@/components/home/games-showcase";
import { HeroWorld } from "@/components/home/hero-world";
import { JourneyMap } from "@/components/home/journey-map";
import { Reveal } from "@/components/home/reveal";
import { SectionTitle } from "@/components/home/section-title";
import { SponsorsBand } from "@/components/home/sponsors-band";
import { TeamGrid } from "@/components/home/team-grid";
import { FEATURES } from "@/config/features";
import { getApplicationCta, getCountdownTarget } from "@/modules/events/public";
import { getHomePageData, getPublicContact, type FeaturedEvent, type PublicEventCard } from "@/modules/events/queries";
import { cn } from "@/utils/cn";
import { formatDate, formatDateTime, formatNumber } from "@/utils/format";

/*
 * Ana sayfa: tek bir piksel oyun dünyası. Sahne (koyu) ve sayfa (açık/koyu tema) bantları sırayla dizilir:
 * hero → geri sayım → hakkında → aşama haritası → ekip → etkinlikler → oyun vitrini → sponsorlar → SSS.
 * İçerik tamamen veritabanından gelir (yalnızca yayındaki ve arşivlenmiş etkinlikler; taslaklar asla).
 * Oyun ve sponsor modülleri (Aşama 4 ve 6) hazır olana kadar sahte kayıt yerine açıklayıcı yer tutucular çizilir.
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

  const body = (
    <>
      {featured ? <FeaturedSections event={featured} now={now} /> : <NoEventHero />}
      {current.length > 0 || past.length > 0 ? (
        <div className="border-t-4 border-secondary/40 py-20 md:py-28">
          {/* Az etkinlik varken iki liste yan yana durur; kalabalıklaşınca alt alta tam genişliğe geçer. */}
          <Container className={cn("grid gap-20", current.length + past.length <= 3 && current.length > 0 && past.length > 0 && "lg:grid-cols-2 lg:gap-12")}>
            {current.length > 0 ? (
              <EventGridSection
                id="diger-etkinlikler"
                icon="map"
                title="Yayındaki diğer etkinlikler"
                description="Aynı dönemde başvuru alan ya da devam eden etkinlikler."
                events={current}
                status="current"
                narrow={current.length + past.length <= 3 && past.length > 0}
              />
            ) : null}
            {past.length > 0 ? (
              <EventGridSection
                id="gecmis-etkinlikler"
                icon="star"
                title="Geçmiş etkinlikler"
                description="Önceki kamplar ve Game Jam'ler, her biri kendi döneminin temasıyla."
                events={past}
                status="past"
                narrow={current.length + past.length <= 3 && current.length > 0}
              />
            ) : null}
          </Container>
        </div>
      ) : null}

      <section aria-labelledby="oyunlar" className="relative overflow-hidden bg-stage py-20 text-stage-foreground md:py-28">
        <div aria-hidden className="absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,var(--secondary)_0_8px,transparent_8px_16px)]" />
        <Container>
          <SectionTitle id="oyunlar" icon="joystick" title="Oyunlar" onStage />
          <Reveal>
            <GamesShowcase />
          </Reveal>
        </Container>
      </section>

      <section aria-labelledby="sponsorlar" className="py-16 md:py-20">
        <Container>
          <Reveal>
            <SponsorsBand contactEmail={contact?.contactEmail ?? null} />
          </Reveal>
        </Container>
      </section>

      {featured && featured.faqs.length > 0 ? (
        <section aria-labelledby="sss" className="pb-20 md:pb-28">
          <Container>
            <SectionTitle id="sss" icon="question" title="Sıkça sorulan sorular" />
            <FaqList faqs={featured.faqs} />
          </Container>
        </section>
      ) : null}
    </>
  );

  // Öne çıkan etkinliğin teması (renkler, sahne, piksel yazı) tüm sayfaya uygulanır.
  return featured ? <EventThemeScope theme={featured.theme}>{body}</EventThemeScope> : body;
}

function FeaturedSections({ event, now }: { event: FeaturedEvent; now: Date }) {
  const cta = getApplicationCta(event, now, FEATURES.applications);
  const countdown = getCountdownTarget(event, now);
  return (
    <>
      <EventHero event={event} cta={cta} />

      {countdown ? (
        <section aria-label="Geri sayım" className="border-y-4 border-secondary bg-stage-surface py-10 text-stage-foreground md:py-12">
          <Container>
            <Countdown
              targetIso={countdown.at.toISOString()}
              fromIso={countdown.from ? countdown.from.toISOString() : null}
              label={countdown.label}
              periodLabel={countdown.periodLabel}
              targetText={formatDateTime(countdown.at)}
            />
          </Container>
        </section>
      ) : null}

      <section id="etkinlik-hakkinda" aria-labelledby="etkinlik-hakkinda-baslik" className="scroll-mt-20 py-20 md:py-28">
        <Container>
          <SectionTitle id="etkinlik-hakkinda-baslik" icon="scroll" title="Etkinlik hakkında" />
          <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
            <Reveal>
              <p className="max-w-2xl text-lg leading-relaxed whitespace-pre-line text-foreground/90">
                {event.description ?? event.summary ?? "Etkinlik açıklaması yakında eklenecek."}
              </p>
              <ProcessTrio />
            </Reveal>
            <Reveal delay={120}>
              <EventFacts event={event} />
            </Reveal>
          </div>
        </Container>
      </section>

      <section id="asamalar-bolumu" aria-labelledby="asamalar" className="relative overflow-hidden bg-stage py-20 text-stage-foreground md:py-28">
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(var(--stage-surface)_2px,transparent_2px),linear-gradient(90deg,var(--stage-surface)_2px,transparent_2px)] bg-[size:48px_48px] opacity-60" />
        <Container className="relative">
          <SectionTitle id="asamalar" icon="map" title="Etkinlik aşamaları" description="Başvurudan sonuçlara beş bölümlük bir yol. Bayraklar geçilen, kilitler sıradaki aşamaları gösterir." onStage />
          <div className="pt-12">
            <JourneyMap phase={event.phase} />
          </div>
        </Container>
      </section>

      {event.memberships.length > 0 ? (
        <section aria-labelledby="ekip" className="py-20 md:py-28">
          <Container>
            <SectionTitle id="ekip" icon="joystick" title="Eğitmenler ve organizasyon ekibi" description="Kamp boyunca eğitimleri veren ve Game Jam'i yürüten ekip." />
            <TeamGrid members={event.memberships} />
          </Container>
        </section>
      ) : null}
    </>
  );
}

/** Kamp → takım → jam: etkinliğin ne olduğunu üç adımda anlatan kısa özet (aşama haritasının ayrıntısı değil). */
function ProcessTrio() {
  const items = [
    { icon: STEP_ICONS.training, title: "Eğitim kampı", text: "Programcılar ve tasarımcılar oyun geliştirmenin temellerini birlikte öğrenir." },
    { icon: STEP_ICONS.team, title: "Takım kurma", text: "Kamp sonunda farklı rollerden katılımcılar takımlara ayrılır." },
    { icon: STEP_ICONS.jam, title: "Game Jam", text: "Takımlar sınırlı sürede kendi oyununu baştan sona geliştirir." },
  ];
  return (
    <ol className="mt-10 grid gap-4 sm:grid-cols-3">
      {items.map((item) => (
        <li key={item.title} className="border-2 border-secondary bg-surface p-4">
          <span aria-hidden className="grid size-12 place-items-center bg-stage">
            <PixelSprite rows={item.icon} className="w-8" />
          </span>
          <h3 className="mt-3 font-display text-lg font-semibold">{item.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{item.text}</p>
        </li>
      ))}
    </ol>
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
    <dl className="h-fit divide-y border-2 border-secondary bg-surface px-5 shadow-pixel">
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
        <div className="grid gap-5 py-5">
          <Quota label="Programcı kontenjanı" value={event.settings.programmerQuota} tone="bg-primary" />
          <Quota label="Tasarımcı kontenjanı" value={event.settings.designerQuota} tone="bg-accent" />
        </div>
      ) : null}
    </dl>
  );
}

/** Kontenjan: sayı + her kişi için bir piksel "koltuk" (çok büyük kontenjanlarda ilk 60 çizilir). */
function Quota({ label, value, tone }: { label: string; value: number; tone: string }) {
  const seats = Math.min(value, 60);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="font-display text-3xl font-semibold">{formatNumber(value)}</dd>
      </div>
      <div aria-hidden className="mt-2 flex flex-wrap gap-1">
        {Array.from({ length: seats }, (_, i) => (
          <span key={i} className={`size-2.5 ${tone}`} />
        ))}
      </div>
    </div>
  );
}

function EventGridSection({
  id,
  icon,
  title,
  description,
  events,
  status,
  narrow,
}: {
  id: string;
  icon: "map" | "star";
  title: string;
  description?: string;
  events: PublicEventCard[];
  status: "current" | "past";
  narrow: boolean;
}) {
  return (
    <section aria-labelledby={id}>
      <SectionTitle id={id} icon={icon} title={title} description={description} />
      <ul className={cn("grid gap-8 sm:grid-cols-2", narrow ? "lg:grid-cols-1 lg:max-w-md" : "lg:grid-cols-3")}>
        {events.map((event, i) => (
          <Reveal as="li" key={event.id} delay={i * 100}>
            <EventCard event={event} status={status} />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

/** Yayında hiç etkinlik yokken: aynı oyun dünyası ve açık bir boş durum (uydurma etkinlik bilgisi yok). */
function NoEventHero() {
  return (
    <section aria-labelledby="hero-title">
      <HeroWorld bubble="Yeni macera yolda!">
        <Container className="relative pt-14 pb-6 lg:flex lg:min-h-[max(36rem,calc(100svh-4rem))] lg:max-h-[48rem] lg:items-center lg:pb-28">
          <div className="max-w-xl">
            <h1 id="hero-title" className="enter hero-title font-display text-5xl leading-[0.95] font-semibold sm:text-6xl">
              Yeni etkinlik yakında
            </h1>
            <p className="enter mt-6 max-w-xl text-lg text-stage-foreground/80" style={{ "--enter-delay": "150ms" } as React.CSSProperties}>
              Şu anda yayında bir kamp ya da Game Jam yok. Bir sonraki etkinlik duyurulduğunda tarihleri, başvuru bilgileri ve programı
              burada yer alacak.
            </p>
          </div>
        </Container>
      </HeroWorld>
    </section>
  );
}
