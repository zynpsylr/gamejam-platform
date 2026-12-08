import type { ReactNode } from "react";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { SECTION_ICONS } from "@/components/pixel/sprites";
import { cn } from "@/utils/cn";

/**
 * Ana sayfa bölüm başlığı: piksel simge karosu + kabartmalı piksel başlık.
 * `onStage`: koyu oyun sahnesi bölümlerinde (harita, oyun vitrini) sahne renkleriyle çizilir.
 */
export function SectionTitle({
  id,
  icon,
  title,
  description,
  onStage = false,
  align = "left",
  className,
}: {
  id: string;
  icon: keyof typeof SECTION_ICONS;
  title: string;
  description?: ReactNode;
  onStage?: boolean;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div className={cn("mb-10 md:mb-14", align === "center" && "text-center", className)}>
      <div className={cn("flex items-center gap-4", align === "center" && "justify-center")}>
        <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center border-2 border-secondary shadow-pixel-sm", onStage ? "bg-stage-surface" : "bg-stage")}>
          <PixelSprite rows={SECTION_ICONS[icon]} className="w-7" />
        </span>
        <h2 id={id} className={cn("section-title font-display text-3xl font-semibold sm:text-4xl md:text-5xl", onStage && "text-stage-foreground")}>
          {title}
        </h2>
      </div>
      {description ? (
        <p className={cn("mt-4 max-w-2xl text-lg", onStage ? "text-stage-foreground/75" : "text-muted-foreground", align === "center" && "mx-auto")}>
          {description}
        </p>
      ) : null}
    </div>
  );
}
