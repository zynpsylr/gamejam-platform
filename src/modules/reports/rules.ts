import { toLocalDateTimeInput } from "@/utils/datetime";

/** Rapor hesapları (saf fonksiyonlar; birim testlidir). */
export type Bar = { label: string; value: number };

/** Değere göre gruplar; sıralı anahtar listesi verilirse o sırayla (boş gruplar 0 ile) döner. */
export function countBy<T>(rows: T[], key: (row: T) => string, order?: readonly string[]): Bar[] {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1);
  if (order) return order.map((label) => ({ label, value: counts.get(label) ?? 0 }));
  return [...counts.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "tr"));
}

/** Türkiye saatine göre günlük sayım; ilk ve son gün arasındaki boş günler 0'dır. En çok son `maxDays` gün döner. */
export function countByDay(dates: Date[], maxDays = 60): { day: string; value: number }[] {
  if (!dates.length) return [];
  const counts = new Map<string, number>();
  for (const date of dates) {
    const day = toLocalDateTimeInput(date).slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const DAY = 86_400_000;
  const days = [...counts.keys()].sort();
  const last = Date.parse(days[days.length - 1]);
  const first = Math.max(Date.parse(days[0]), last - (maxDays - 1) * DAY);
  return Array.from({ length: Math.round((last - first) / DAY) + 1 }, (_, i) => {
    const day = new Date(first + i * DAY).toISOString().slice(0, 10);
    return { day, value: counts.get(day) ?? 0 };
  });
}

/** İlk n grup, kalanlar "Diğer" altında. */
export function topWithOther(bars: Bar[], n: number): Bar[] {
  if (bars.length <= n) return bars;
  const other = bars.slice(n).reduce((s, b) => s + b.value, 0);
  return [...bars.slice(0, n), { label: "Diğer", value: other }];
}

/** Yüzde (tam sayıya yuvarlı); payda 0 ise null. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}
