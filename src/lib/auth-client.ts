import { createAuthClient } from "better-auth/react";

/** Tarayıcı tarafı Better Auth istemcisi (aynı origin üzerinden /api/auth). */
export const authClient = createAuthClient();

/**
 * Oturumu kapatır ve giriş ekranını tam sayfa yükler. Next.js (cacheComponents) ayrılınan sayfaları durumlarıyla bellekte
 * tutar; router.push ile dönülseydi önceki kullanıcının ekranları ve giriş formuna yazdığı şifre sekmede kalırdı.
 */
export async function signOutToLogin(): Promise<void> {
  await authClient.signOut();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- tam sayfa yükleme bilerek isteniyor
  window.location.assign("/login");
}
