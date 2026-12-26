/**
 * Oturum IP'sini okunur biçime çevirir; yalnızca gösterim içindir.
 * Better Auth IPv6 adreslerinin yalnızca /64 ağ bölümünü saklar: ::1 (bu bilgisayar) veritabanında tamamen sıfır görünür.
 */
export function formatIpAddress(value: string | null): string | null {
  const ip = value?.trim();
  if (!ip) return null;
  if (!ip.includes(":")) return ip.startsWith("127.") ? `Yerel (${ip})` : ip;
  let short: string;
  try {
    short = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  } catch {
    return null;
  }
  return short === "::" || short === "::1" ? "Yerel (::1)" : short;
}
