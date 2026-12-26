import Link from "next/link";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { AnimatedDino } from "@/components/brand/animated-dino";
import { getPublicPhaseLabel } from "@/modules/events/public";
import type { PublicEventCard } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

/**
 * Etkinlik kartı (oyun vitrini kartı tarzında). Her kart kendi etkinlik temasıyla çizilir; kapak görseli yoksa
 * etkinliğin renkleriyle piksel bir sahne üretilir. Üzerine gelince kart yükselir, kapak piksel adımlarla yakınlaşır.
 * Başlık etkinlik detay sayfasına bağlanır; bağlantı tüm kartı kaplar (klavyede tek odak noktası).
 */
export function EventCard({ event, status }: { event: Pick<PublicEventCard, "id" | "slug" | "name" | "year" | "summary" | "phase" | "applicationOpensAt" | "applicationClosesAt" | "startsAt" | "endsAt" | "theme">; status: "current" | "past" }) {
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
          {status === "current" ? getPublicPhaseLabel(event, new Date()) : "Arşiv"}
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

/** Kapak görseli olmayan etkinlik için: kampüs gecesi etkinliğin kendi renginde, maskot ve büyük yıl. */
function GeneratedCover({ year }: { year: number }) {
  return (
    <div aria-hidden className="camp-cover">
      <AnimatedDino className="absolute right-[7%] bottom-[5%] w-[27%]" />
      <span className="absolute bottom-[9%] left-[6%] font-display text-6xl leading-none font-semibold text-lamp [text-shadow:4px_4px_0_var(--stage)]">{year}</span>
    </div>
  );
}
