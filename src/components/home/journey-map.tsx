import { Check } from "lucide-react";
import type { EventPhase } from "@/generated/prisma/enums";
import { AnimatedDino } from "@/components/brand/animated-dino";
import { JOURNEY_STEPS, getJourneyStates, type JourneyStepState } from "@/modules/events/public";
import { cn } from "@/utils/cn";

const STATE_TEXT: Record<JourneyStepState, string> = { done: "tamamlandı", current: "şu anki aşama", upcoming: "sırada" };

/**
 * Etkinlik aşamaları gece kampüsünde bir yol olarak çizilir: beş durak, her biri bir yol lambası.
 * Geçilen durakların lambası yanar, mevcut durak parlar ve maskot orada bekler, sıradakiler sönüktür.
 * Durum ayrıca numara/onay işareti ve metinle anlatılır. Masaüstünde yatay, mobilde dikey.
 */
export function JourneyMap({ phase }: { phase: EventPhase }) {
  const states = getJourneyStates(phase);
  return (
    <ol className="camp-journey relative grid gap-10 md:grid-cols-5 md:gap-6">
      {/* Yol: masaüstünde yatay, mobilde dikey kesikli piksel çizgi */}
      <span
        aria-hidden
        className="absolute top-0 bottom-0 left-7 w-1 bg-[repeating-linear-gradient(to_bottom,var(--border)_0_8px,transparent_8px_16px)] md:top-[7.125rem] md:right-[12.5%] md:bottom-auto md:left-[12.5%] md:h-1 md:w-auto md:bg-[repeating-linear-gradient(to_right,var(--border)_0_8px,transparent_8px_16px)]"
      />
      {JOURNEY_STEPS.map((step, index) => {
        const state = states[index];
        return (
          <li key={step.key} className={cn("relative flex gap-5 md:flex-col md:items-center md:gap-0 md:text-center")} aria-current={state === "current" ? "step" : undefined}>
            <div aria-hidden className="hidden h-22 shrink-0 flex-col items-center justify-end md:flex">
              {state === "current" ? (
                <AnimatedDino className="mb-2 w-20" />
              ) : null}
            </div>
            <span
              className={cn(
                "relative z-10 grid size-14 shrink-0 place-items-center border-2 font-display text-xl font-semibold",
                state === "done" && "border-lamp bg-lamp text-lamp-ink",
                state === "current" && "camp-lamp-current border-lamp bg-lamp text-lamp-ink",
                state === "upcoming" && "border-input bg-background text-muted-foreground",
              )}
            >
              {state === "done" ? <Check aria-hidden className="size-6" strokeWidth={3} /> : index + 1}
            </span>
            <div className="md:mt-4">
              <h3 className="font-display text-xl font-semibold">{step.label}</h3>
              <p className="sr-only">Durum: {STATE_TEXT[state]}</p>
              {state === "current" ? <p className="mt-1 text-sm font-semibold text-lamp-text">Şu an bu aşamadayız</p> : null}
              <p className="mt-1 max-w-xs text-sm text-muted-foreground md:mx-auto">{step.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
