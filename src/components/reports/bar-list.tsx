import type { Bar } from "@/modules/reports/rules";

/**
 * Tek serili yatay çubuk grafik; tablo olarak işaretlenir (ekran okuyucu ve yazdırma için tablo görünümü kendisidir).
 * Tek renk (büyüklük), değer etiketi metin renginde, çubuk üzerine gelince tam değer gösterilir.
 */
export function BarList({ title, bars, unit = "", format }: { title: string; bars: Bar[]; unit?: string; format?: (v: number) => string }) {
  const max = Math.max(0, ...bars.map((b) => b.value));
  const text = (v: number) => (format ? format(v) : v.toLocaleString("tr-TR") + unit);
  return (
    <figure className="border bg-card p-4">
      <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>
      {bars.length === 0 || max === 0 ? (
        <p className="text-sm text-muted-foreground">Veri yok.</p>
      ) : (
        <table className="w-full border-separate border-spacing-y-1 text-sm">
          <thead className="sr-only"><tr><th scope="col">Grup</th><th scope="col">Değer</th></tr></thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.label} title={`${b.label}: ${text(b.value)}`} className="group">
                <th scope="row" className="w-2/5 pr-3 text-left font-normal text-muted-foreground group-hover:text-foreground">{b.label}</th>
                <td className="relative">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-3 rounded-r-[4px] bg-link transition-opacity group-hover:opacity-80" style={{ width: `${Math.max(b.value > 0 ? 2 : 0, (b.value / max) * 85)}%` }} />
                    <span className="tabular-nums">{text(b.value)}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
