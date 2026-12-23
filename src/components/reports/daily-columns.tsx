const dayFormatter = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "short" });
const label = (day: string) => dayFormatter.format(new Date(day));

/**
 * Günlük sayılar için tek serili sütun grafik. Üzerine gelinen günün değeri gösterilir;
 * aynı veri altta açılabilir tablo olarak da bulunur.
 */
export function DailyColumns({ title, days }: { title: string; days: { day: string; value: number }[] }) {
  const max = Math.max(0, ...days.map((d) => d.value));
  const total = days.reduce((sum, d) => sum + d.value, 0);
  const peak = days.find((d) => d.value === max);
  return (
    <figure className="border bg-card p-4">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      {!days.length || !peak ? (
        <p className="mt-3 text-sm text-muted-foreground">Veri yok.</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted-foreground">
            {label(days[0].day)} – {label(days[days.length - 1].day)}: {total.toLocaleString("tr-TR")} başvuru. En yoğun gün {label(peak.day)} ({max.toLocaleString("tr-TR")}).
          </p>
          <div className="mt-8 flex gap-2">
            <div aria-hidden className="flex h-36 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums">
              <span className="-translate-y-1/2">{max}</span>
              <span className="translate-y-1/2">0</span>
            </div>
            <div aria-hidden className="flex h-36 flex-1 items-end gap-0.5 border-t border-b border-t-border/60 border-b-border">
              {days.map((d) => (
                <div key={d.day} className="group relative flex h-full max-w-12 flex-1 items-end hover:bg-muted">
                  <div className="w-full rounded-t-[4px] bg-link" style={{ height: `${(d.value / max) * 100}%` }} />
                  <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 border bg-popover px-2 py-0.5 text-xs whitespace-nowrap text-popover-foreground group-hover:block">
                    {label(d.day)}: {d.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">Tablo olarak göster</summary>
            <table className="mt-2 w-full max-w-xs">
              <thead><tr className="border-b text-left"><th scope="col" className="py-1">Gün</th><th scope="col" className="py-1 text-right">Başvuru</th></tr></thead>
              <tbody>{days.map((d) => <tr key={d.day} className="border-b"><th scope="row" className="py-1 text-left font-normal">{label(d.day)}</th><td className="py-1 text-right tabular-nums">{d.value}</td></tr>)}</tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  );
}
