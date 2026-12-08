import type { Metadata } from "next";
import { Instrument_Sans, Pixelify_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/layout/theme-provider";
import "./globals.css";

/** Piksel font: yalnızca marka kimliği ve özel başlıklar (docs/DESIGN_SYSTEM.md §4). */
const pixel = Pixelify_Sans({ variable: "--font-pixel", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"] });
/** Metin fontu: okunaklı, Türkçe karakter destekli. */
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Game Jam · Oyun Geliştirme Kampı", template: "%s · Game Jam" },
  description: "Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam etkinlik platformu.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${pixel.variable} ${body.variable}`}>
      <body className="min-h-dvh">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
