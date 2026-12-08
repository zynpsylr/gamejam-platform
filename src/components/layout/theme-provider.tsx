"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Varsayılan marka görünümü koyu temadır. Kullanıcının seçimi (açık/koyu/sistem) tarayıcıda saklanır
 * ve sonraki ziyaretlerde korunur. Tema sınıfı <html> üzerine `dark` / `light` olarak yazılır.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="dark" enableSystem themes={["light", "dark"]} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
