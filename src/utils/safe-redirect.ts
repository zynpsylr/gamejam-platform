/**
 * Yalnızca uygulama içi göreli yollara yönlendirir (açık yönlendirme koruması).
 * "//evil", "/\evil" (tarayıcılar ters bölüyü bölüye çevirir) ve kontrol karakterli değerler reddedilir.
 */
export function safeNextPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
