"use client";

import { useEffect, useState } from "react";
import { splitRemaining } from "@/modules/events/public";

const UNITS = [
  { key: "days", label: "gün" },
  { key: "hours", label: "saat" },
  { key: "minutes", label: "dakika" },
  { key: "seconds", label: "saniye" },
] as const;

const SEGMENTS = 24;

/**
 * Arcade skor tabelası gibi geri sayım. Hedef sunucuda seçilir (modules/events/public.ts), kalan süre tarayıcıda
 * saniyede bir hesaplanır. Değişen rakam kısa bir "düşme" animasyonuyla gelir. Dönem başlangıcı biliniyorsa
 * geçen süre piksel bir ilerleme çubuğuyla gösterilir. İlk sunucu çiziminde rakamlar boştur (hidrasyon farkı olmaz).
 */
export function Countdown({
  targetIso,
  fromIso,
  label,
  periodLabel,
  targetText,
}: {
  targetIso: string;
  fromIso: string | null;
  label: string;
  periodLabel: string;
  targetText: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const target = new Date(targetIso).getTime();
  const remaining = now === null ? null : splitRemaining(target - now);
  const from = fromIso ? new Date(fromIso).getTime() : null;
  const progress = now !== null && from !== null && target > from ? Math.min(1, Math.max(0, (now - from) / (target - from))) : null;
  const filled = progress === null ? 0 : Math.round(progress * SEGMENTS);

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
      <div>
        <p className="font-display text-sm text-accent">
          <span aria-hidden className="blink mr-2 inline-block size-2 bg-accent align-middle" />
          Geri sayım
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold text-stage-foreground sm:text-4xl">{label}</h2>
        <p className="mt-2 text-stage-foreground/75">
          <time dateTime={targetIso}>{targetText}</time>
        </p>
        {remaining?.done ? <p className="mt-2 font-semibold text-accent">Süre doldu.</p> : null}
        {progress !== null ? (
          <div className="mt-6 max-w-md">
            <div className="flex justify-between text-xs text-stage-foreground/70">
              <span>{periodLabel}</span>
              <span>%{Math.round(progress * 100)} tamamlandı</span>
            </div>
            <div
              className="mt-2 flex gap-1 border-2 border-stage-foreground/60 bg-stage p-1"
              role="progressbar"
              aria-label={`${periodLabel} ilerlemesi`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              {Array.from({ length: SEGMENTS }, (_, i) => (
                <span key={i} className={i < filled ? "h-3 flex-1 bg-accent" : "h-3 flex-1 bg-stage-surface"} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <ol className="grid grid-cols-4 gap-2 sm:gap-4" aria-label="Kalan süre">
        {UNITS.map((unit) => {
          const value = remaining ? String(remaining[unit.key]).padStart(2, "0") : "--";
          return (
            <li key={unit.key} className="flex flex-col items-center">
              <span className="relative grid h-20 w-full min-w-[4.25rem] place-items-center overflow-hidden border-2 border-primary bg-stage shadow-[4px_4px_0_0_var(--primary)] sm:h-28 sm:min-w-28">
                <span aria-hidden className="absolute inset-x-0 top-1/2 h-0.5 bg-stage-surface" />
                <span key={value} className="digit-drop relative font-display text-4xl font-semibold tabular-nums text-stage-foreground sm:text-6xl" suppressHydrationWarning>
                  {value}
                </span>
              </span>
              <span className="mt-2 text-xs text-stage-foreground/75 sm:text-sm">{unit.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
