/**
 * Herkese açık site menüsü. Henüz geliştirilmemiş sayfalar `enabled: false` ile işaretlidir;
 * bağlantı olarak çizilmez, "Yakında" olarak gösterilir. Sayfa tamamlandığında yalnızca `enabled` açılır.
 */
export type PublicNavItem = { label: string; href: string; enabled: boolean };

export const PUBLIC_NAV: PublicNavItem[] = [
  { label: "Ana Sayfa", href: "/", enabled: true },
  { label: "Etkinlikler", href: "/events", enabled: true },
  { label: "Oyunlar", href: "/games", enabled: false },
  { label: "Galeri", href: "/gallery", enabled: false },
];

export const FOOTER_LINKS: PublicNavItem[] = [
  { label: "Etkinlikler", href: "/events", enabled: true },
  { label: "Oyunlar", href: "/games", enabled: false },
  { label: "Galeri", href: "/gallery", enabled: false },
  { label: "Belge doğrulama", href: "/verify", enabled: false },
];

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Etkinliğin başvuru ve takip sayfası (config/features.ts → FEATURES.applications). */
export function applicationPath(eventSlug: string): string {
  return `/events/${eventSlug}/apply`;
}
