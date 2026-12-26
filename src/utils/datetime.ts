/** Uygulamanın gösterim saat dilimi. Veritabanında tüm zamanlar UTC saklanır. */
export const APP_TIME_ZONE = "Europe/Istanbul";

// Biçimlendirici oluşturmak pahalıdır; binlerce tarih dönüştüren raporlar için saat dilimi başına bir kez kurulur.
const offsetFormatters = new Map<string, Intl.DateTimeFormat>();

function offsetFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = offsetFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    offsetFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = offsetFormatter(timeZone).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * `datetime-local` girdisini ("2026-07-01T09:30") Türkiye saati olarak yorumlayıp UTC Date'e çevirir.
 * Geçersiz değerde `null` döner.
 */
export function parseLocalDateTime(value: string, timeZone = APP_TIME_ZONE): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const naiveUtc = Date.UTC(y, mo - 1, d, h, mi);
  // Saat dilimi ofsetini, hedef anın kendisinde hesapla (yaz saati değişimlerine dayanıklı).
  const firstGuess = naiveUtc - timeZoneOffsetMs(new Date(naiveUtc), timeZone);
  const result = new Date(naiveUtc - timeZoneOffsetMs(new Date(firstGuess), timeZone));
  if (Number.isNaN(result.getTime())) return null;
  return result;
}

/** UTC Date'i `datetime-local` girdisinin beklediği Türkiye saati metnine çevirir. */
export function toLocalDateTimeInput(date: Date | null | undefined, timeZone = APP_TIME_ZONE): string {
  if (!date) return "";
  const local = new Date(date.getTime() + timeZoneOffsetMs(date, timeZone));
  return local.toISOString().slice(0, 16);
}
