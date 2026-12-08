import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/utils/cn";
import { AnimatedDino } from "@/components/brand/animated-dino";

/** Original project artwork. An event's administrator-supplied cover always takes precedence. */
export function EventStage({ label, coverImageUrl, customMascot, className }: { label: string; coverImageUrl?: string | null; customMascot?: ReactNode; className?: string }) {
  return (
    <div className={cn("camp-scene", className)}>
      {coverImageUrl ? (
        // Event covers are administrator-supplied HTTPS URLs.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverImageUrl} alt={label} className="camp-scene-image" fetchPriority="high" />
      ) : (
        <Image src="/images/gamejam-campus-v2.webp" alt={label} fill sizes="100vw" preload className="camp-scene-image" />
      )}
      <div className="camp-scene-shade" aria-hidden />
      {customMascot ? <div className="camp-custom-mascot" aria-hidden>{customMascot}</div> : null}
      {!customMascot && !coverImageUrl ? <AnimatedDino className="camp-scene-dino" /> : null}
      <div className="camp-fireflies" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--spark": i } as CSSProperties} />)}</div>
    </div>
  );
}
