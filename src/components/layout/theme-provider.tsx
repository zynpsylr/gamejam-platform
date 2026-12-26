"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * İki alanın teması ayrıdır: herkese açık site koyu (gece sahnesi), kullanıcı ve yönetim panelleri açık başlar.
 * Kullanıcının seçimi (açık/koyu/sistem) alan başına tarayıcıda saklanır; birini değiştirmek diğerini etkilemez.
 * Sağlayıcı kök layout'ta değil alan layout'larındadır. Tema sınıfı <html> üzerine `dark` / `light` olarak yazılır.
 */
const AREAS = {
  public: { storageKey: "theme", defaultTheme: "dark" },
  panel: { storageKey: "theme-panel", defaultTheme: "light" },
} as const;

export function ThemeProvider({ area, children }: { area: keyof typeof AREAS; children: ReactNode }) {
  return (
    <NextThemesProvider key={area} {...AREAS[area]} attribute="class" enableSystem themes={["light", "dark"]} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
