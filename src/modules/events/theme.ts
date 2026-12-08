/**
 * Etkinlik temasını CSS değişkenlerine çevirir (saf fonksiyon). Değişkenler yalnızca etkinlik kapsayıcısına
 * (EventThemeScope) yazılır; uygulamanın geri kalanı ve diğer etkinlikler etkilenmez.
 *
 * - Marka renkleri (--primary, --secondary, --accent) iki temada da etkinlik rengini alır.
 * - Dolgu üzerindeki metin rengi (--primary-foreground, --accent-foreground) kontrasta göre otomatik seçilir.
 * - Sahne renkleri (--stage-*) etkinlik görselinin "oyun ekranı"dır; açık/koyu temadan bağımsızdır.
 */
import type { EventDisplayFont } from "@/generated/prisma/enums";
import { DEFAULT_EVENT_THEME, DISPLAY_FONT_VARIABLES } from "@/config/event-theme";
import { HEX_COLOR, pickReadable } from "@/utils/color";

export type EventThemeValues = {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  displayFont: EventDisplayFont;
};

const safe = (value: string, fallback: string) => (HEX_COLOR.test(value) ? value : fallback);

export function buildEventThemeVars(theme: EventThemeValues | null | undefined): Record<`--${string}`, string> {
  const t = theme ?? DEFAULT_EVENT_THEME;
  const d = DEFAULT_EVENT_THEME;
  const primary = safe(t.primaryColor, d.primaryColor);
  const secondary = safe(t.secondaryColor, d.secondaryColor);
  const accent = safe(t.accentColor, d.accentColor);
  const background = safe(t.backgroundColor, d.backgroundColor);
  const surface = safe(t.surfaceColor, d.surfaceColor);
  const text = safe(t.textColor, d.textColor);
  const inkOptions = [background, text];
  return {
    "--primary": primary,
    "--primary-foreground": pickReadable(primary, inkOptions),
    "--secondary": secondary,
    "--secondary-foreground": pickReadable(secondary, inkOptions),
    "--accent": accent,
    "--accent-foreground": pickReadable(accent, inkOptions),
    "--stage": background,
    "--stage-surface": surface,
    "--stage-foreground": text,
    "--font-pixel": DISPLAY_FONT_VARIABLES[t.displayFont] ?? DISPLAY_FONT_VARIABLES.PIXELIFY_SANS,
  };
}
