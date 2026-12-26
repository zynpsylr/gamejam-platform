import type { EventDisplayFont } from "@/generated/prisma/enums";

/**
 * Yeni etkinlik teması varsayılanı: 2026 paleti (docs/DESIGN_SYSTEM.md §3.1).
 * Prisma şemasındaki @default değerleriyle aynıdır; tema satırı olmayan etkinlikler de bununla görünür.
 */
export const DEFAULT_EVENT_THEME = {
  primaryColor: "#12DDE3",
  secondaryColor: "#0957B8",
  accentColor: "#A3F34B",
  backgroundColor: "#07152F",
  surfaceColor: "#0C2850",
  textColor: "#F4F8FF",
  displayFont: "PIXELIFY_SANS",
  mascotImageUrl: null,
  logoUrl: null,
  coverImageUrl: null,
  homeSections: [],
} as const satisfies {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  displayFont: EventDisplayFont;
  mascotImageUrl: null;
  logoUrl: null;
  coverImageUrl: null;
  homeSections: readonly [];
};

export const DISPLAY_FONT_LABELS: Record<EventDisplayFont, string> = {
  PIXELIFY_SANS: "Pixelify Sans (varsayılan)",
  JERSEY_10: "Jersey 10",
  TINY_5: "Tiny5",
};

/** layout.tsx'te next/font ile tanımlanan CSS değişkenleri. */
export const DISPLAY_FONT_VARIABLES: Record<EventDisplayFont, string> = {
  PIXELIFY_SANS: "var(--font-pixelify)",
  JERSEY_10: "var(--font-jersey)",
  TINY_5: "var(--font-tiny)",
};

/** Metin/zemin çiftleri için en az kontrast (WCAG AA, normal metin). */
export const MIN_TEXT_CONTRAST = 4.5;
