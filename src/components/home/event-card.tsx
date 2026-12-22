import Link from "next/link";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { DINO_IDLE } from "@/components/pixel/sprites";
import { PHASE_LABELS } from "@/config/events";
import type { PublicEventCard } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

/**
 * Etkinlik kartı (oyun vitrini kartı tarzında). Her kart kendi etkinlik temasıyla çizilir; kapak görseli yoksa
 * etkinliğin renkleriyle piksel bir sahne üretilir. Üzerine gelince kart yükselir, kapak piksel adımlarla yakınlaşır.
 * Başlık etkinlik detay sayfasına bağlanır; bağlantı tüm kartı kaplar (klavyede tek odak noktası).
 */
export function EventCard({ event, status }: { event: Pick<PublicEventCard, "slug" | "name" | "year" | "summary" | "phase" | "startsAt" | "endsAt" | "theme">; status: "current" | "past" }) {
  return (
    <EventThemeScope theme={event.theme} as="article" className="camp-event-card group relative flex h-full flex-col border-2 border-secondary bg-surface shadow-pixel transition-transform duration-200 hover:-translate-y-1.5">
      <div className="relative aspect-[16/10] overflow-hidden border-b-2 border-secondary bg-stage">
        <div className="cover-zoom size-full">
          {event.theme?.coverImageUrl ? (
            // Kapak görseli yönetim panelinden https adresi olarak girilir.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.theme.coverImageUrl} alt="" className="size-full object-cover" />
          ) : (
            <GeneratedCover year={event.year} />
          )}
        </div>
        <span className={status === "current" ? "absolute top-3 left-3 bg-accent px-2 py-0.5 font-display text-xs text-accent-foreground" : "absolute top-3 left-3 bg-stage-foreground px-2 py-0.5 font-display text-xs text-stage"}>
          {status === "current" ? PHASE_LABELS[event.phase] : "Arşiv"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="font-display text-2xl font-semibold leading-tight"><Link href={`/events/${event.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring">{event.name}</Link></h3>
        {event.summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{event.summary}</p> : null}
        <p className="mt-auto pt-2 text-sm font-medium">
          <span className="sr-only">Tarih: </span>
          {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
        </p>
      </div>
    </EventThemeScope>
  );
}

/** Kapak görseli olmayan etkinlik için: etkinlik renkleriyle gece şehri, tepeler, zemin, maskot ve büyük yıl. */
function GeneratedCover({ year }: { year: number }) {
  const city = [10, 16, 12, 20, 9, 14, 22, 11, 17, 13, 19, 10, 15, 21, 12, 9];
  return (
    <div aria-hidden className="relative size-full">
      <svg viewBox="0 0 96 60" preserveAspectRatio="xMidYMax slice" className="pixelated absolute inset-0 size-full">
        <rect width={96} height={60} className="fill-stage" />
        <rect y={30} width={96} height={30} className="fill-secondary/15" />
        {[[6, 6], [17, 12], [29, 4], [44, 10], [57, 5], [70, 13], [83, 7], [90, 18]].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} className="fill-stage-foreground/60" />
        ))}
        {city.map((h, i) => (
          <g key={i}>
            <rect x={i * 6} y={50 - h} width={5} height={h} className="fill-stage-surface" />
            {h > 12 ? <rect x={i * 6 + 2} y={50 - h + 3} width={1} height={2} className="fill-primary/60" /> : null}
          </g>
        ))}
        <rect y={50} width={96} height={1} className="fill-primary" />
        <rect y={51} width={96} height={9} className="fill-secondary" />
      </svg>
      <PixelSprite rows={DINO_IDLE} className="absolute right-[8%] bottom-[16%] w-[17%]" />
      <span className="absolute top-[16%] left-[7%] font-display text-5xl font-semibold text-stage-foreground [text-shadow:3px_3px_0_var(--secondary)]">{year}</span>
    </div>
  );
}
