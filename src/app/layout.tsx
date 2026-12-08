import type { Metadata } from "next";
import { Instrument_Sans, Jersey_10, Pixelify_Sans, Tiny5 } from "next/font/google";
import { ThemeProvider } from "@/components/layout/theme-provider";
import "./globals.css";

/** Piksel font: yalnızca marka kimliği ve özel başlıklar (docs/DESIGN_SYSTEM.md §4). */
const pixel = Pixelify_Sans({ variable: "--font-pixelify", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"] });
/**
 * Etkinlik temasında seçilebilen alternatif piksel fontlar (EventDisplayFont). Önceden yüklenmez:
 * tarayıcı yalnızca bir etkinlik bu fontu kullandığında indirir. Türkçe glifler (ğ ş ı İ) tarayıcıda kontrol edildi;
 * Silkscreen bu harfleri içermediği için listeye alınmadı.
 */
const jersey = Jersey_10({ variable: "--font-jersey", subsets: ["latin", "latin-ext"], weight: "400", preload: false });
const tiny = Tiny5({ variable: "--font-tiny", subsets: ["latin", "latin-ext"], weight: "400", preload: false });
/** Metin fontu: okunaklı, Türkçe karakter destekli. */
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Game Jam · Oyun Geliştirme Kampı", template: "%s · Game Jam" },
  description: "Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam etkinlik platformu.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${pixel.variable} ${jersey.variable} ${tiny.variable} ${body.variable}`}>
      <body className="min-h-dvh">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
