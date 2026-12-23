import { Check } from "lucide-react";
import type { EventPhase } from "@/generated/prisma/enums";
import { Mascot } from "@/components/brand/mascot";
import { JOURNEY_STEPS, getJourneyStates, type JourneyStepState } from "@/modules/events/public";
import { JOURNEY_STEP_TONES } from "@/config/events";
import { cn } from "@/utils/cn";

/** Her aşamanın rengi sabittir; PhaseBadge aynı renkleri kullanır (config/events.ts). */
const STEP_TONES = JOURNEY_STEPS.map((step) => `tone-${JOURNEY_STEP_TONES[step.key]}`);

const STATE_TEXT: Record<JourneyStepState, string> = { done: "tamamlandı", current: "şu anki aşama", upcoming: "sırada" };

/**
 * Etkinlik aşamaları bir oyun "seviye haritası" gibi çizilir: beş durak, aralarında piksel yol.
 * Mevcut aşamanın üstünde maskot durur. Masaüstünde yatay, mobilde dikey.
 */
export function JourneyMap({ phase }: { phase: EventPhase }) {
  const states = getJourneyStates(phase);
  return (
    <ol className="camp-journey relative grid gap-10 md:grid-cols-5 md:gap-6">
      {/* Yol: masaüstünde yatay, mobilde dikey kesikli piksel çizgi */}
      <span
        aria-hidden
        className="absolute top-0 bottom-0 left-7 w-1 bg-[repeating-linear-gradient(to_bottom,var(--border)_0_8px,transparent_8px_16px)] md:top-[6.625rem] md:right-[12.5%] md:bottom-auto md:left-[12.5%] md:h-1 md:w-auto md:bg-[repeating-linear-gradient(to_right,var(--border)_0_8px,transparent_8px_16px)]"
      />
      {JOURNEY_STEPS.map((step, index) => {
        const state = states[index];
        return (
          <li key={step.key} className={cn(STEP_TONES[index], "relative flex gap-5 md:flex-col md:items-center md:gap-0 md:text-center")} aria-current={state === "current" ? "step" : undefined}>
            <div aria-hidden className="hidden h-20 shrink-0 flex-col items-center justify-end md:flex">
              {state === "current" ? (
                <span className="animate-idle mb-2 block text-mascot">
                  <Mascot scale={3} className="mascot-on-page" />
                </span>
              ) : null}
            </div>
            <span
              className={cn(
                "relative z-10 grid size-14 shrink-0 place-items-center border-2 font-display text-xl font-semibold",
                state === "done" && "border-tone bg-tone text-level-ink",
                state === "current" && "border-tone bg-tone text-level-ink shadow-pixel",
                state === "upcoming" && "border-tone bg-background text-tone-text",
              )}
            >
              {state === "done" ? <Check aria-hidden className="size-6" strokeWidth={3} /> : index + 1}
            </span>
            <div className="md:mt-4">
              <h3 className={cn("font-display text-xl font-semibold", state === "upcoming" && "text-tone-text")}>{step.label}</h3>
              <p className="sr-only">Durum: {STATE_TEXT[state]}</p>
              {state === "current" ? <p className="mt-1 text-sm font-semibold text-tone-text">Şu an bu aşamadayız</p> : null}
              <p className="mt-1 max-w-xs text-sm text-muted-foreground md:mx-auto">{step.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
