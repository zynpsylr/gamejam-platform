/** Herkese açık site menüsü. */
type PublicNavItem = { label: string; href: string };

export const PUBLIC_NAV: PublicNavItem[] = [
  { label: "Ana Sayfa", href: "/" },
  { label: "Etkinlikler", href: "/events" },
  { label: "Oyunlar", href: "/games" },
  { label: "Galeri", href: "/gallery" },
];

export const FOOTER_LINKS: PublicNavItem[] = [
  { label: "Etkinlikler", href: "/events" },
  { label: "Oyunlar", href: "/games" },
  { label: "Galeri", href: "/gallery" },
  { label: "Belge doğrulama", href: "/verify" },
];

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Etkinliğin başvuru ve takip sayfası. */
export function applicationPath(eventSlug: string): string {
  return `/events/${eventSlug}/apply`;
}
