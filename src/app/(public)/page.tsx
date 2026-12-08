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
import { JourneyMap } from "@/components/home/journey-map";
import { TeamGrid } from "@/components/home/team-grid";
import { FEATURES } from "@/config/features";
import { getApplicationCta, getCountdownTarget } from "@/modules/events/public";
import { getHomePageData, type FeaturedEvent, type PublicEventCard } from "@/modules/events/queries";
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
  const { featured, current, past } = await getHomePageData(now);

  return (
    <>
      {featured ? <FeaturedSections event={featured} now={now} /> : <NoEventHero />}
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
      {featured && featured.faqs.length > 0 ? (
        <EventThemeScope theme={featured.theme} as="section" aria-labelledby="sss" className="border-t py-16 md:py-24">
          <Container>
            <SectionHeader pixel id="sss" title="Sıkça sorulan sorular" />
            <FaqList faqs={featured.faqs} />
          </Container>
        </EventThemeScope>
      ) : null}
    </>
  );
}

function FeaturedSections({ event, now }: { event: FeaturedEvent; now: Date }) {
  const cta = getApplicationCta(event, now, FEATURES.applications);
  const countdown = getCountdownTarget(event, now);
  return (
    <EventThemeScope theme={event.theme}>
      <EventHero event={event} cta={cta} />

      {countdown ? (
        <section aria-label="Geri sayım" className="border-b bg-surface py-10">
          <Container>
            <Countdown targetIso={countdown.at.toISOString()} label={countdown.label} targetText={formatDateTime(countdown.at)} />
          </Container>
        </section>
      ) : null}

      <section id="etkinlik-hakkinda" aria-labelledby="etkinlik-hakkinda-baslik" className="scroll-mt-20 py-16 md:py-24">
        <Container className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <SectionHeader pixel id="etkinlik-hakkinda-baslik" title="Etkinlik hakkında" className="mb-6" />
            <p className="max-w-2xl text-lg leading-relaxed whitespace-pre-line text-foreground/90">
              {event.description ?? event.summary ?? "Etkinlik açıklaması yakında eklenecek."}
            </p>
          </div>
          <EventFacts event={event} />
        </Container>
      </section>

      <section aria-labelledby="asamalar" className="border-y bg-surface/40 py-16 md:py-24">
        <Container>
          <SectionHeader pixel id="asamalar" title="Etkinlik aşamaları" />
          <JourneyMap phase={event.phase} />
        </Container>
      </section>

      {event.memberships.length > 0 ? (
        <section aria-labelledby="ekip" className="py-16 md:py-24">
          <Container>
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
    <section aria-labelledby={id} className="border-t py-16 md:py-24">
      <Container>
        <SectionHeader pixel id={id} title={title} description={description} />
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard event={event} showPhase={showPhase} />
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
    <section aria-labelledby="hero-title" className="border-b">
      <Container className="grid items-center gap-12 py-12 md:py-20 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <h1 id="hero-title" className="font-display text-5xl font-semibold leading-[0.95] sm:text-6xl">
            Yeni etkinlik yakında
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Şu anda yayında bir kamp ya da Game Jam yok. Bir sonraki etkinlik duyurulduğunda tarihleri, başvuru bilgileri ve
            programı burada yer alacak.
          </p>
        </div>
        <EventStage label="Piksel dinozor maskot, oyun kolu, kod ve kalem motifleri" bubble="Yeni macera yolda!" />
      </Container>
    </section>
  );
}
