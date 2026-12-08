"use client";

import { useEffect, useState } from "react";
import { splitRemaining } from "@/modules/events/public";

const UNITS = [
  { key: "days", label: "gün" },
  { key: "hours", label: "saat" },
  { key: "minutes", label: "dakika" },
  { key: "seconds", label: "saniye" },
] as const;

/**
 * Geri sayım: hedef sunucuda seçilir (modules/events/public.ts), kalan süre tarayıcıda her saniye hesaplanır.
 * İlk çizimde (sunucu HTML'i) rakamlar boş kalır; hidrasyon farkı oluşmaz. Süre dolunca sayaç sıfırda durur.
 */
export function Countdown({ targetIso, label, targetText }: { targetIso: string; label: string; targetText: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = now === null ? null : splitRemaining(new Date(targetIso).getTime() - now);

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="font-display text-2xl font-semibold sm:text-3xl">{label}</h2>
        <p className="mt-1 text-muted-foreground">
          <time dateTime={targetIso}>{targetText}</time>
        </p>
        {remaining?.done ? <p className="mt-2 font-medium text-link">Süre doldu.</p> : null}
      </div>
      <ol className="grid grid-cols-4 gap-2 sm:gap-3" aria-label="Kalan süre">
        {UNITS.map((unit) => {
          const value = remaining ? remaining[unit.key] : null;
          return (
            <li key={unit.key} className="flex min-w-16 flex-col items-center border-2 border-secondary bg-background px-2 py-3 shadow-pixel-sm sm:min-w-24 sm:px-4">
              <span className="font-display text-3xl font-semibold tabular-nums text-foreground sm:text-5xl" suppressHydrationWarning>
                {value === null ? "--" : String(value).padStart(2, "0")}
              </span>
              <span className="mt-1 text-xs text-muted-foreground sm:text-sm">{unit.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
