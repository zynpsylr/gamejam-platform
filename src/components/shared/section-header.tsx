import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/**
 * Herkese açık sitede bölüm başlığı. `pixel` başlığı piksel fontla yazar (yalnızca özel başlıklar için);
 * varsayılan başlık okunaklı metin fontuyla yazılır.
 */
export function SectionHeader({
  title,
  description,
  action,
  pixel = false,
  as: Heading = "h2",
  id,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  pixel?: boolean;
  as?: "h1" | "h2" | "h3";
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        <Heading id={id} className={cn(pixel ? "font-display text-3xl font-semibold sm:text-4xl" : "text-2xl font-semibold sm:text-3xl")}>
          <span aria-hidden className="mr-3 inline-block size-3 translate-y-[-0.15em] bg-accent align-middle" />
          {title}
        </Heading>
        {description ? <p className="mt-3 text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
