import type { EventPhase } from "@/generated/prisma/enums";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { DINO_IDLE, FLAG, LOCK, STEP_ICONS } from "@/components/pixel/sprites";
import { Reveal } from "@/components/home/reveal";
import { JOURNEY_STEPS, getJourneyStates, type JourneyStepState } from "@/modules/events/public";
import { cn } from "@/utils/cn";

const STATE_TEXT: Record<JourneyStepState, string> = { done: "tamamlandı", current: "şu anki aşama", upcoming: "sırada" };

/**
 * Etkinlik akışı bir oyun "dünya haritası" olarak çizilir: beş durak, aralarında yürüyen kesikli yol.
 * Tamamlanan durakta bayrak, mevcut durakta maskot, sıradakilerde kilit vardır. Masaüstünde zikzak, mobilde dikey.
 */
export function JourneyMap({ phase }: { phase: EventPhase }) {
  const states = getJourneyStates(phase);
  return (
    <div className="relative">
      {/* Masaüstü yol: duraklar arasından geçen zikzak kesikli çizgi */}
      <svg aria-hidden viewBox="0 0 1000 200" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[200px] w-full md:block">
        <polyline
          points="100,40 300,120 500,40 700,120 900,40"
          className="map-path fill-none stroke-stage-foreground/40"
          strokeWidth="6"
          strokeDasharray="14 12"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span aria-hidden className="absolute top-0 bottom-0 left-8 w-1.5 bg-[repeating-linear-gradient(to_bottom,color-mix(in_srgb,var(--stage-foreground)_40%,transparent)_0_12px,transparent_12px_22px)] md:hidden" />
      <ol className="relative grid gap-10 md:grid-cols-5 md:gap-4">
        {JOURNEY_STEPS.map((step, index) => {
          const state = states[index];
          return (
            <Reveal
              as="li"
              key={step.key}
              delay={index * 90}
              className={cn("relative flex gap-5 md:flex-col md:items-center md:text-center", index % 2 === 1 ? "md:mt-20" : "md:mt-0")}
            >
              <div aria-current={state === "current" ? "step" : undefined} className="contents">
                <div className="relative shrink-0">
                  {state === "current" ? (
                    <PixelSprite rows={DINO_IDLE} className="dino-idle absolute -top-16 left-1/2 w-14 -translate-x-1/2 md:-top-[4.5rem] md:w-16" />
                  ) : null}
                  {state === "done" ? <PixelSprite rows={FLAG} className="absolute -top-9 right-0 w-6" /> : null}
                  <span
                    className={cn(
                      "relative z-10 grid size-16 place-items-center border-4 transition-transform duration-200 hover:-translate-y-1 md:size-20",
                      state === "done" && "border-accent bg-stage-surface",
                      state === "current" && "node-pulse border-primary bg-stage-surface",
                      state === "upcoming" && "border-stage-foreground/25 bg-stage",
                    )}
                  >
                    <PixelSprite rows={STEP_ICONS[step.key]} className={cn("w-9 md:w-11", state === "upcoming" && "opacity-35")} />
                    {state === "upcoming" ? <PixelSprite rows={LOCK} className="absolute -right-2 -bottom-2 w-5 bg-stage p-0.5" /> : null}
                  </span>
                </div>
                <div className="md:mt-5">
                  <p className={cn("font-display text-xs", state === "upcoming" ? "text-stage-foreground/50" : "text-accent")}>
                    {String(index + 1).padStart(2, "0")} · {state === "current" ? "Şu an buradayız" : state === "done" ? "Tamamlandı" : "Sırada"}
                  </p>
                  <h3 className={cn("mt-1 font-display text-xl font-semibold", state === "upcoming" ? "text-stage-foreground/60" : "text-stage-foreground")}>
                    {step.label}
                  </h3>
                  <p className="sr-only">Durum: {STATE_TEXT[state]}</p>
                  <p className="mt-1 max-w-xs text-sm text-stage-foreground/70 md:mx-auto">{step.description}</p>
                </div>
              </div>
            </Reveal>
          );
        })}
      </ol>
    </div>
  );
}
