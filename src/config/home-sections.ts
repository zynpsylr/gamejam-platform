/**
 * Ana sayfa düzeni. Etkinlik kendi bölümlerini sıralar ve gizler (event_themes.homeSections).
 * Karşılama sahnesi ve "yayında etkinlik yok" ekranı düzene dahil değildir; her zaman en üsttedir.
 */
export const HOME_SECTIONS = ["COUNTDOWN", "ABOUT", "JOURNEY", "TEAM", "EVENTS", "GAMES", "SPONSORS", "FAQ"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const HOME_SECTION_LABELS: Record<HomeSection, string> = {
  COUNTDOWN: "Geri sayım",
  ABOUT: "Etkinlik hakkında",
  JOURNEY: "Etkinlik aşamaları",
  TEAM: "Eğitmenler ve ekip",
  EVENTS: "Diğer ve geçmiş etkinlikler",
  GAMES: "Oyunlar",
  SPONSORS: "Sponsorlar",
  FAQ: "Sık sorulan sorular",
};

/** Kayıtlı düzen; boş, tanınmayan veya tekrarlı değerler yok sayılır. Hiç geçerli bölüm yoksa varsayılan sıra. */
export function resolveHomeSections(saved: readonly string[] | null | undefined): HomeSection[] {
  const valid = [...new Set(saved ?? [])].filter((key): key is HomeSection => (HOME_SECTIONS as readonly string[]).includes(key));
  return valid.length ? valid : [...HOME_SECTIONS];
}
