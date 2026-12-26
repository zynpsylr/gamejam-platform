import { env } from "@/lib/env";
import { readGameFile } from "@/lib/storage";
import { streamBytes } from "@/lib/stream";
import { GAME_CONTENT_TYPES, extensionOf } from "@/modules/games/build";
import { gamesOrigin, hasSeparateGamesOrigin, verifyPlayToken } from "@/modules/games/play-token";

/**
 * HTML5 oyun dosyaları. Yalnızca oyun origin'inden ve geçerli imzalı yol parçasıyla sunulur; çerez/oturum okunmaz.
 * Yanıtın kendi CSP `sandbox` yönergesi, dosya çerçeve dışında doğrudan açılsa bile oyunu ana uygulamadan izole eder.
 */
export async function GET(request: Request, { params }: { params: Promise<{ versionId: string; token: string; path: string[] }> }) {
  const { versionId, token, path } = await params;
  const host = request.headers.get("host");
  if (hasSeparateGamesOrigin() && host !== new URL(gamesOrigin()).host) return notFound();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(versionId) || !verifyPlayToken(versionId, token)) return notFound();
  let relative: string;
  try {
    relative = path.map((p) => decodeURIComponent(p)).join("/");
  } catch {
    return notFound();
  }
  const type = GAME_CONTENT_TYPES[extensionOf(relative)];
  if (!type) return notFound();
  const bytes = await readGameFile(versionId, relative);
  if (!bytes) return notFound();
  return new Response(streamBytes(bytes), { headers: { ...gameHeaders(), "Content-Type": type, "Content-Length": String(bytes.length) } });
}

function gameHeaders() {
  const sandbox = hasSeparateGamesOrigin() ? "sandbox allow-scripts allow-same-origin allow-pointer-lock" : "sandbox allow-scripts allow-pointer-lock";
  const csp = [
    "default-src 'self' data: blob:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:",
    "style-src 'self' 'unsafe-inline' data: blob:",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self' data: blob:",
    "connect-src 'self' data: blob:",
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    `frame-ancestors ${new URL(env().APP_URL).origin}`,
    sandbox,
  ].join("; ");
  return {
    "Content-Security-Policy": csp,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Access-Control-Allow-Origin": "*",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-read=()",
    "Cache-Control": "private, max-age=3600",
  };
}

function notFound() {
  return new Response("Bulunamadı", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
}
