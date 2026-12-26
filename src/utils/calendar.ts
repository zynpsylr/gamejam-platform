import { toLocalDateTimeInput } from "@/utils/datetime";

/** Türkiye saatine göre gün anahtarı: "2026-12-26". */
export const dayKey = (date: Date) => toLocalDateTimeInput(date).slice(0, 10);

/** URL'deki "YYYY-AA" değerini doğrular; geçersizse içinde bulunulan ay. */
export function parseMonth(value: string | string[] | undefined, now: Date): string {
  return typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) ? value : dayKey(now).slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + delta, 1)).toISOString().slice(0, 7);
}

/** Ayı pazartesiden başlayan haftalara böler. Ay dışındaki günler de anahtarıyla döner; böylece her hafta 7 gündür. */
export function monthWeeks(month: string): string[][] {
  const [year, index] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, index - 1, 1));
  const cursor = new Date(first);
  cursor.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const weeks: string[][] = [];
  do {
    weeks.push(Array.from({ length: 7 }, () => {
      const key = cursor.toISOString().slice(0, 10);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      return key;
    }));
  } while (cursor.toISOString().slice(0, 7) === month);
  return weeks;
}
