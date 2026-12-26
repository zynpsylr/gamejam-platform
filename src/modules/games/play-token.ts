import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/**
 * Oyun origin'i çerez taşımaz; erişim, ana uygulamanın yetki kontrolünden sonra ürettiği kısa ömürlü imzalı yol parçasıyla verilir.
 * Biçim: `<bitiş saniyesi>.<HMAC>`; anahtar BETTER_AUTH_SECRET'ten ayrı bir bağlamla türetilir.
 */
function sign(versionId: string, exp: number) {
  return createHmac("sha256", env().BETTER_AUTH_SECRET).update(`game-play:v1:${versionId}:${exp}`).digest("base64url").slice(0, 32);
}

export function createPlayToken(versionId: string, ttlSeconds: number, now = Date.now()) {
  const exp = Math.floor(now / 1000) + ttlSeconds;
  return `${exp}.${sign(versionId, exp)}`;
}

export function verifyPlayToken(versionId: string, token: string, now = Date.now()) {
  const match = /^(\d{10})\.([A-Za-z0-9_-]{32})$/.exec(token);
  if (!match) return false;
  const exp = Number(match[1]);
  if (exp * 1000 < now) return false;
  const expected = Buffer.from(sign(versionId, exp));
  const given = Buffer.from(match[2]);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function gamesOrigin() {
  return new URL(env().GAMES_ORIGIN ?? env().APP_URL).origin;
}

/** Ayrı oyun origin'i yapılandırıldıysa çerçeveye allow-same-origin verilebilir; yoksa çerçeve opak origin'de kalır. */
export function hasSeparateGamesOrigin() {
  return !!env().GAMES_ORIGIN && new URL(env().GAMES_ORIGIN!).host !== new URL(env().APP_URL).host;
}

/** Sitede oynatma adresi. Harici bağlantıyla teslim edilen sürümün sitede dosyası yoktur; null döner. */
export function playUrl(version: { id: string; entryPath: string | null }, ttlSeconds: number) {
  if (!version.entryPath) return null;
  const entry = version.entryPath.split("/").map(encodeURIComponent).join("/");
  return `${gamesOrigin()}/play/${version.id}/${createPlayToken(version.id, ttlSeconds)}/${entry}`;
}
