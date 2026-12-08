import { EventThemeScope } from "@/components/event/event-theme-scope";
import { PhaseBadge } from "@/components/shared/status-badge";
import type { PublicEventCard } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

/**
 * Etkinlik kartı (geçmiş ve yayındaki diğer etkinlikler). Her kart kendi etkinlik temasıyla çizilir;
 * kapak görseli yoksa etkinlik renkleriyle üretilmiş piksel kapak gösterilir.
 * Etkinlik detay sayfası henüz olmadığı için kart bir bağlantı değildir.
 */
export function EventCard({ event, showPhase = false }: { event: PublicEventCard; showPhase?: boolean }) {
  return (
    <EventThemeScope theme={event.theme} as="article" className="camp-event-card flex h-full flex-col border-2 border-secondary bg-surface shadow-pixel">
      <div className="relative aspect-[16/9] overflow-hidden border-b-2 border-secondary bg-stage">
        {event.theme?.coverImageUrl ? (
          // Kapak görseli yönetim panelinden https adresi olarak girilir.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.theme.coverImageUrl} alt="" className="size-full object-cover" />
        ) : (
          <GeneratedCover year={event.year} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-xl font-semibold leading-tight">{event.name}</h3>
          {showPhase ? <PhaseBadge phase={event.phase} /> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          <span className="sr-only">Tarih: </span>
          {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
        </p>
      </div>
    </EventThemeScope>
  );
}

/** Kapak görseli olmayan etkinlik için: etkinlik renkleriyle piksel ufuk ve büyük yıl. */
function GeneratedCover({ year }: { year: number }) {
  const hills = [2, 3, 5, 4, 2, 3, 6, 7, 5, 3, 2, 4, 5, 3, 2, 3];
  return (
    <div aria-hidden className="relative size-full">
      <svg viewBox="0 0 64 36" preserveAspectRatio="none" className="pixelated absolute inset-0 size-full">
        <rect width={64} height={36} className="fill-stage" />
        {[[6, 5], [17, 9], [29, 4], [44, 8], [57, 5], [51, 14]].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} className="fill-stage-foreground/50" />
        ))}
        {hills.map((h, i) => (
          <rect key={i} x={i * 4} y={29 - h} width={4} height={h} className="fill-stage-surface" />
        ))}
        <rect x={0} y={29} width={64} height={1} className="fill-primary" />
        <rect x={0} y={30} width={64} height={6} className="fill-secondary" />
      </svg>
      <span className="absolute inset-x-0 top-[22%] text-center font-display text-5xl font-semibold text-stage-foreground">{year}</span>
    </div>
  );
}
