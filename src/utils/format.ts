import { APP_TIME_ZONE } from "@/utils/datetime";

const LOCALE = "tr-TR";

const dateFormatter = new Intl.DateTimeFormat(LOCALE, { timeZone: APP_TIME_ZONE, day: "numeric", month: "long", year: "numeric" });
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const numberFormatter = new Intl.NumberFormat(LOCALE);
const currencyFormatter = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "TRY" });

export function formatDate(date: Date | null | undefined): string {
  return date ? dateFormatter.format(date) : "—";
}

export function formatDateTime(date: Date | null | undefined): string {
  return date ? dateTimeFormatter.format(date) : "—";
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** Para değerleri Decimal olarak gelir; string'e çevrilmiş haliyle biçimlendirilir. */
export function formatCurrency(value: number | string): string {
  return currencyFormatter.format(typeof value === "string" ? Number(value) : value);
}

/** Türkçe karakterleri sadeleştirerek URL uyumlu kısa ad üretir. */
export function slugify(input: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u" };
  return input
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (char) => map[char] ?? char)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Dosya boyutu (Türkçe ondalık): 1,5 MB */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(value)} ${units[unit]}`;
}
