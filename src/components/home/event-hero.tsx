import Link from "next/link";
import { ArrowDown, CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { EventMascot } from "@/components/event/event-mascot";
import { HeroWorld } from "@/components/home/hero-world";
import { BRAND } from "@/config/brand";
import { PHASE_LABELS } from "@/config/events";
import { applicationPath } from "@/config/navigation";
import type { ApplicationCta } from "@/modules/events/public";
import type { FeaturedEvent } from "@/modules/events/queries";
import { formatDate, formatDateTime } from "@/utils/format";

/** "Oyun Geliştirme Kampı 2027" → ad ve yıl ayrı çizilir; ad yılı içermiyorsa olduğu gibi kalır. */
function splitTitle(name: string, year: number) {
  const suffix = ` ${year}`;
  return name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}

function ctaNote(cta: ApplicationCta): string {
  switch (cta.state) {
    case "open":
      return `Son başvuru: ${formatDateTime(cta.closesAt)}`;
    case "unavailable":
      return `Başvuru formu hazırlanıyor; açıldığında bu buton etkinleşecek. Son başvuru: ${formatDateTime(cta.closesAt)}`;
    case "upcoming":
      return cta.opensAt ? `Başvurular ${formatDateTime(cta.opensAt)} tarihinde açılacak.` : "Başvuru tarihleri yakında duyurulacak.";
    case "closed":
      return "Bu etkinliğin başvuru dönemi sona erdi.";
  }
}

function bubbleText(cta: ApplicationCta, phaseLabel: string) {
  if (cta.state === "open" || cta.state === "unavailable") return "Takımına katılmaya hazır mısın?";
  if (cta.state === "upcoming") return "Başvurular yakında!";
  return phaseLabel;
}

/** Hero'da kademeli giriş: her öğe kendi gecikmesiyle (CSS .enter). */
const delay = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as React.CSSProperties;

export function EventHero({ event, cta }: { event: FeaturedEvent; cta: ApplicationCta }) {
  const title = splitTitle(event.name, event.year);
  const applying = cta.state === "open" || cta.state === "unavailable";
  const phaseLabel = applying ? "Başvurular açık" : PHASE_LABELS[event.phase];
  const showApply = cta.state !== "closed";

  return (
    <section aria-labelledby="hero-title">
      <HeroWorld
        bubble={bubbleText(cta, phaseLabel)}
        mascot={event.theme?.mascotImageUrl ? <EventMascot imageUrl={event.theme.mascotImageUrl} className="dino-idle" /> : undefined}
      >
        <Container className="relative pt-10 pb-4 sm:pt-14 lg:flex lg:min-h-[max(40rem,calc(100svh-4rem))] lg:max-h-[52rem] lg:items-center lg:pt-10 lg:pb-28">
          <div className="max-w-xl lg:max-w-[40rem]">
            <p className="enter inline-flex items-center gap-2 border-2 border-accent bg-stage/70 px-3 py-1 font-display text-sm text-accent" style={delay(0)}>
              <span aria-hidden className="blink size-2 bg-accent" />
              {phaseLabel}
            </p>
            <h1 id="hero-title" className="mt-6 font-display font-semibold leading-[0.92]">
              <span className="enter hero-title block text-5xl sm:text-6xl" style={delay(120)}>
                {title}
              </span>
              {title !== event.name ? (
                <>
                  {" "}
                  <span className="enter hero-year mt-2 inline-block text-7xl sm:text-8xl" style={delay(240)}>
                    {event.year}
                  </span>
                </>
              ) : null}
            </h1>
            <p className="enter typing mt-5 font-display text-xl text-primary sm:text-2xl" style={delay(360)}>
              {BRAND.tagline}
            </p>
            {event.summary ? (
              <p className="enter mt-4 max-w-lg text-lg text-stage-foreground/80" style={delay(440)}>
                {event.summary}
              </p>
            ) : null}
            <div className="enter mt-8 flex flex-wrap items-center gap-4" style={delay(540)}>
              {showApply ? (
                cta.state === "open" ? (
                  <Button asChild variant="pixel" size="lg" className="cta-bounce">
                    <Link href={applicationPath(event.slug)}>Başvuru Yap</Link>
                  </Button>
                ) : (
                  <Button variant="pixel" size="lg" disabled aria-describedby="hero-cta-note">
                    Başvuru Yap
                  </Button>
                )
              ) : null}
              <Button
                asChild
                size="lg"
                variant={showApply ? "outline" : "pixel"}
                className={showApply ? "group rounded-none border-2 border-stage-foreground/70 bg-transparent text-stage-foreground hover:bg-stage-foreground hover:text-stage" : "group"}
              >
                <a href="#etkinlik-hakkinda">
                  Etkinliği İncele <ArrowDown aria-hidden className="transition-transform group-hover:translate-y-0.5" />
                </a>
              </Button>
            </div>
            <p id="hero-cta-note" className="enter mt-3 max-w-md text-sm text-stage-foreground/70" style={delay(600)}>
              {ctaNote(cta)}
            </p>
            <ul className="enter mt-8 flex flex-wrap gap-2 text-sm" style={delay(680)} aria-label="Etkinlik özeti">
              {event.startsAt ? (
                <HudChip icon={<CalendarDays />} label="Kamp başlangıcı">
                  {formatDate(event.startsAt)}
                </HudChip>
              ) : null}
              {event.location ? (
                <HudChip icon={<MapPin />} label="Konum">
                  {event.location}
                </HudChip>
              ) : null}
            </ul>
          </div>
        </Container>
      </HeroWorld>
    </section>
  );
}

function HudChip({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2 border-2 border-secondary bg-stage-surface/85 px-2.5 py-1 text-stage-foreground [&_svg]:size-4 [&_svg]:text-primary">
      <span aria-hidden>{icon}</span>
      <span className="sr-only">{label}:</span>
      {children}
    </li>
  );
}
