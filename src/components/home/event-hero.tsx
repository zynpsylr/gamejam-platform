import Link from "next/link";
import { CalendarDays, Code2, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { EventMascot } from "@/components/event/event-mascot";
import { EventStage } from "@/components/home/event-stage";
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
  if (cta.state === "open" || cta.state === "unavailable") return "Başvurular açık!";
  if (cta.state === "upcoming") return "Başvurular yakında!";
  return phaseLabel;
}

export function EventHero({ event, cta }: { event: FeaturedEvent; cta: ApplicationCta }) {
  const title = splitTitle(event.name, event.year);
  const applying = cta.state === "open" || cta.state === "unavailable";
  const phaseLabel = applying ? "Başvurular açık" : PHASE_LABELS[event.phase];
  const showApply = cta.state !== "closed";

  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden border-b">
      <Container className="grid items-center gap-12 py-12 md:py-20 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
        <div>
          <p className="inline-flex items-center gap-2 border-2 border-primary px-3 py-1 text-sm font-semibold text-link">
            <span aria-hidden className="size-2 bg-accent" />
            {phaseLabel}
          </p>
          <h1 id="hero-title" className="mt-6 font-display font-semibold leading-[0.95]">
            <span className="block text-5xl sm:text-6xl">{title}</span>
            {title !== event.name ? (
              <>
                {" "}
                <span className="hero-year mt-3 block text-6xl sm:text-7xl xl:text-8xl">
                  {event.year}
                </span>
              </>
            ) : null}
          </h1>
          {event.summary ? <p className="mt-6 max-w-xl text-lg text-muted-foreground">{event.summary}</p> : null}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {showApply ? (
              cta.state === "open" ? (
                <Button asChild variant="pixel" size="lg">
                  <Link href={applicationPath(event.slug)}>Başvuru Yap</Link>
                </Button>
              ) : (
                <Button variant="pixel" size="lg" disabled aria-describedby="hero-cta-note">
                  Başvuru Yap
                </Button>
              )
            ) : null}
            <Button asChild variant={showApply ? "outline" : "pixel"} size="lg" className={showApply ? "rounded-none border-2" : undefined}>
              <a href="#etkinlik-hakkinda">Etkinliği İncele</a>
            </Button>
          </div>
          <p id="hero-cta-note" className="mt-4 max-w-md text-sm text-muted-foreground">
            {ctaNote(cta)}
          </p>
        </div>
        <EventStage
          label={`${event.name} sahnesi: piksel dinozor maskot, oyun kolu, kod ve kalem motifleri`}
          bubble={bubbleText(cta, phaseLabel)}
          customMascot={event.theme?.mascotImageUrl ? <EventMascot imageUrl={event.theme.mascotImageUrl} /> : undefined}
          hud={
            <>
              {event.startsAt ? (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CalendarDays aria-hidden className="size-4 text-primary" />
                  <span className="sr-only">Etkinlik başlangıcı:</span>
                  {formatDate(event.startsAt)}
                </span>
              ) : (
                <span />
              )}
              {event.settings ? (
                <span className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1" title="Programcı kontenjanı">
                    <Code2 aria-hidden className="size-4 text-primary" />
                    <span className="sr-only">Programcı kontenjanı:</span>
                    {event.settings.programmerQuota}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Tasarımcı kontenjanı">
                    <PenTool aria-hidden className="size-4 text-accent" />
                    <span className="sr-only">Tasarımcı kontenjanı:</span>
                    {event.settings.designerQuota}
                  </span>
                </span>
              ) : null}
            </>
          }
        />
      </Container>
    </section>
  );
}
