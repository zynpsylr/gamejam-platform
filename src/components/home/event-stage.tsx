import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/utils/cn";
import { ArcadeArtwork } from "@/components/home/arcade-artwork";

/** Original project artwork. An event's administrator-supplied cover always takes precedence. */
export function EventStage({ label, coverImageUrl, customMascot, className }: { label: string; coverImageUrl?: string | null; customMascot?: ReactNode; className?: string }) {
  return (
    <div className={cn("camp-scene", className)}>
      {coverImageUrl ? (
        // Event covers are administrator-supplied HTTPS URLs.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverImageUrl} alt={label} className="camp-scene-image" fetchPriority="high" />
      ) : customMascot ? (
        <Image src="/images/gamejam-campus-v2.webp" alt={label} fill sizes="100vw" preload className="camp-scene-image" />
      ) : (
        <ArcadeArtwork label={label} />
      )}
      <div className="camp-scene-shade" aria-hidden />
      {customMascot ? <div className="camp-custom-mascot" aria-hidden>{customMascot}</div> : null}
      <div className="camp-fireflies" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--spark": i } as CSSProperties} />)}</div>
    </div>
  );
}
import Image from "next/image";
