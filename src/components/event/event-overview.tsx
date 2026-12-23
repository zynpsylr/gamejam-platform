import type { ReactNode } from "react";
import { CalendarDays, Code2, MapPin, PenTool, Send } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { Countdown } from "@/components/home/countdown";
import { EventHero } from "@/components/home/event-hero";
import { JourneyMap } from "@/components/home/journey-map";
import { TeamGrid } from "@/components/home/team-grid";
import { FEATURES } from "@/config/features";
import { getApplicationCta, getCountdownTarget } from "@/modules/events/public";
import type { FeaturedEvent } from "@/modules/events/queries";
import { formatDate, formatDateTime, formatNumber } from "@/utils/format";

/**
 * Etkinliğin tanıtım bölümleri (hero, geri sayım, hakkında, aşama haritası, ekip). Ana sayfada öne çıkan etkinlik ve
 * etkinlik detay sayfası aynı bileşeni kullanır; her etkinlik kendi temasıyla çizilir.
 */
export function EventOverview({ event, now }: { event: FeaturedEvent; now: Date }) {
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
            <div className="camp-disciplines"><div className="tone-cyan"><Code2 aria-hidden /><h3>Kodla</h3><p>Mekanikleri kur, fikrini oynanabilir hâle getir.</p></div><div className="tone-pink"><PenTool aria-hidden /><h3>Tasarla</h3><p>Karakterlere, dünyalara ve hikâyelere hayat ver.</p></div></div>
          </div>
          <div data-reveal><EventFacts event={event} /></div>
        </Container>
      </section>

      <section id="yol-haritasi" aria-labelledby="asamalar" className="camp-journey-section">
        <Container>
          <div data-reveal className="camp-section-heading tone-violet"><span className="camp-section-index">Macera nasıl ilerliyor?</span><SectionHeader pixel id="asamalar" title="Etkinlik aşamaları" /><p className="text-muted-foreground">İlk başvurudan son oynanışa, her adımda birlikte.</p></div>
          <JourneyMap phase={event.phase} />
        </Container>
      </section>

      {event.memberships.length > 0 ? (
        <section aria-labelledby="ekip" className="camp-team-section tone-orange" data-reveal>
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

function Fact({ icon, label, tone, children }: { icon: ReactNode; label: string; tone: string; children: ReactNode }) {
  return (
    <div className={`flex gap-4 py-4 ${tone}`}>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center bg-tone text-level-ink [&_svg]:size-5">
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
      <Fact tone="tone-orange" icon={<CalendarDays />} label="Etkinlik tarihleri">
        {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
      </Fact>
      <Fact tone="tone-lime" icon={<Send />} label="Başvuru dönemi">
        {formatDate(event.applicationOpensAt)} – {formatDate(event.applicationClosesAt)}
      </Fact>
      {event.location ? (
        <Fact tone="tone-violet" icon={<MapPin />} label="Konum">
          {event.location}
        </Fact>
      ) : null}
      {event.settings ? (
        <div className="grid grid-cols-2 gap-4 py-4">
          <Quota tone="tone-cyan" icon={<Code2 />} label="Programcı kontenjanı" value={event.settings.programmerQuota} />
          <Quota tone="tone-pink" icon={<PenTool />} label="Tasarımcı kontenjanı" value={event.settings.designerQuota} />
        </div>
      ) : null}
    </dl>
  );
}

function Quota({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className={tone}>
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4">
        <span aria-hidden className="text-tone-text">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="mt-1 font-display text-4xl font-semibold text-tone-text">{formatNumber(value)}</dd>
    </div>
  );
}

