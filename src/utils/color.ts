/** Renk yardımcıları (WCAG 2.x göreli parlaklık ve kontrast oranı). Girdi: #RRGGBB. */

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  if (!HEX_COLOR.test(hex)) throw new Error(`Geçersiz renk: ${hex}`);
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Bir dolgu rengi üzerinde adaylardan en okunaklı olanı seçer (ör. buton metni). */
export function pickReadable(fill: string, candidates: readonly string[]): string {
  return candidates.reduce((best, c) => (contrastRatio(fill, c) > contrastRatio(fill, best) ? c : best));
}
