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
export function Countdown({ targetIso, fromIso, periodLabel, label, targetText }: { targetIso: string; fromIso: string | null; periodLabel: string; label: string; targetText: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = now === null ? null : splitRemaining(new Date(targetIso).getTime() - now);
  const from = fromIso ? new Date(fromIso).getTime() : null;
  const target = new Date(targetIso).getTime();
  const progress = now !== null && from !== null && target > from ? Math.round(Math.min(1, Math.max(0, (now - from) / (target - from))) * 100) : null;

  return (
    <div className="camp-countdown flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="font-display text-2xl font-semibold sm:text-3xl">{label}</h2>
        <p className="mt-1 text-muted-foreground">
          <time dateTime={targetIso}>{targetText}</time>
        </p>
        {remaining?.done ? <p className="mt-2 font-medium text-link">Süre doldu.</p> : null}
        {progress !== null ? <div className="mt-3 max-w-sm"><p className="text-xs text-muted-foreground">{periodLabel} · %{progress} tamamlandı</p><progress className="mt-2 h-1 w-full accent-primary" value={progress} max={100} aria-label={`${periodLabel} ilerlemesi`} /></div> : null}
      </div>
      <ol className="tone-cycle grid grid-cols-4 gap-2 sm:gap-3" aria-label="Kalan süre">
        {UNITS.map((unit) => {
          const value = remaining ? remaining[unit.key] : null;
          return (
            <li key={unit.key} className="camp-countdown-unit">
              <span key={value} className="camp-countdown-digit font-display font-semibold tabular-nums" suppressHydrationWarning>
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
