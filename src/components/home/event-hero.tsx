import Link from "next/link";
import { ArrowDown, ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { EventStage } from "@/components/home/event-stage";
import { EventMascot } from "@/components/event/event-mascot";
import { applicationPath } from "@/config/navigation";
import { getPublicPhaseLabel, showsCompetitionContent, type ApplicationCta } from "@/modules/events/public";
import type { EventPhase } from "@/generated/prisma/enums";
import type { FeaturedEvent } from "@/modules/events/queries";
import { formatDate, formatDateTime } from "@/utils/format";

function ctaNote(cta: ApplicationCta, phase: EventPhase): string {
  switch (cta.state) {
    case "open": return `Son başvuru: ${formatDateTime(cta.closesAt)}`;
    case "unavailable": return "Başvuru formu hazırlanıyor. Başvurular bu sayfadan alınacak.";
    case "upcoming": return cta.opensAt ? `Başvurular ${formatDateTime(cta.opensAt)} tarihinde açılacak.` : "Başvuru tarihleri yakında duyurulacak.";
    case "closed": return showsCompetitionContent(phase) ? "Bu etkinliğin başvuru dönemi sona erdi." : "Başvuru dönemi sona erdi. Takımlar, oyunlar ve fotoğraflar Game Jam başlayınca bu sayfada yer alacak.";
  }
}

export function EventHero({ event, cta, now }: { event: FeaturedEvent; cta: ApplicationCta; now: Date }) {
  const suffix = ` ${event.year}`;
  const title = event.name.endsWith(suffix) ? event.name.slice(0, -suffix.length) : event.name;
  return (
    <section aria-labelledby="hero-title" className="camp-hero">
      <EventStage coverImageUrl={event.theme?.coverImageUrl} customMascot={event.theme?.mascotImageUrl ? <EventMascot imageUrl={event.theme.mascotImageUrl} /> : undefined} label="Gece kampüsü, saat kulesi, oyun geliştirme masaları ve beyaz dinozorla özgün piksel oyun dünyası" />
      <Container className="camp-hero-content">
        {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası veya organizatörün verdiği https adresi */}
        {event.theme?.logoUrl ? <img src={event.theme.logoUrl} alt={event.name + " logosu"} className="hero-enter mb-4 h-16 w-auto max-w-56 object-contain" /> : null}
        <p className="camp-status hero-enter"><span aria-hidden />{getPublicPhaseLabel(event, now)}</p>
        <p className="camp-hero-eyebrow hero-enter">Bir fikir. Bir ekip. Senin oyunun.</p>
        <h1 id="hero-title" className="camp-hero-title hero-enter">
          {title}{title !== event.name ? <span className="camp-hero-year">{event.year}</span> : null}
        </h1>
        {event.summary ? <p className="camp-hero-summary hero-enter">{event.summary}</p> : null}
        <div className="camp-hero-actions hero-enter">
          {cta.state === "open" ? (
            <Button asChild variant="pixel" size="lg"><Link href={applicationPath(event.slug)}>Başvuru Yap <ArrowUpRight /></Link></Button>
          ) : cta.state !== "closed" ? (
            <Button variant="pixel" size="lg" disabled aria-describedby="hero-cta-note">Başvuru Yap <ArrowUpRight /></Button>
          ) : null}
          <a className="camp-explore" href="#etkinlik-hakkinda">Etkinliği İncele <ArrowDown size={16} /></a>
        </div>
        <p id="hero-cta-note" className="camp-hero-note hero-enter">{ctaNote(cta, event.phase)}</p>
        <div className="camp-hero-meta hero-enter">
          {event.startsAt ? <span><CalendarDays size={15} aria-hidden />{formatDate(event.startsAt)} – {formatDate(event.endsAt)}</span> : null}
          {event.location ? <span><MapPin size={15} aria-hidden />{event.location}</span> : null}
        </div>
      </Container>
      <a href="#etkinlik-hakkinda" className="camp-scroll"><span aria-hidden>↓</span><span>Kampı keşfet</span></a>
    </section>
  );
}
