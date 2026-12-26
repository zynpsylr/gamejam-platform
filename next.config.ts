import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
/** Tarayıcı büyük dosyaları doğrudan bu adrese yükler (src/lib/direct-upload.ts). */
const blobUploads = process.env.STORAGE_DRIVER === "vercel-blob" ? " https://vercel.com/api/blob/" : "";
/** `has: host` eşleşmesi portu yok sayar; bu yüzden yalnızca ad karşılaştırılır. */
const gamesHost = process.env.GAMES_ORIGIN ? new URL(process.env.GAMES_ORIGIN).hostname : null;
const appOrigin = process.env.APP_URL ? new URL(process.env.APP_URL) : null;

/**
 * Temel CSP. Next.js satır içi betikleri nedeniyle script-src 'unsafe-inline' içerir. Nonce tabanlı CSP her sayfayı
 * istek anında üretmeyi gerektirir (önbellekli/kısmi ön işlenmiş sayfalarla çelişir); kabul edilen risk ve telafi
 * edici önlemler docs/SECURITY_REPORT.md'de.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Oyun çerçevesi (ayrı oyun origin'i, https) ve YouTube/Vimeo tanıtım videoları.
  "frame-src 'self' https:",
  `connect-src 'self'${isDev ? " ws:" : ""}${blobUploads}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Oyun alan adı yalnızca /play/ altını sunar; diğer adresler ana siteye gider (ters vekil olmayan ortamlar için de geçerli).
    if (!gamesHost || !appOrigin || gamesHost === appOrigin.hostname) return [];
    return [{ source: "/((?!play/).*)", has: [{ type: "host", value: gamesHost.replace(/[.]/g, "\\.") }], destination: appOrigin.origin, permanent: false }];
  },
  async headers() {
    // /play altındaki HTML5 oyun dosyaları kendi (çerçevelenebilir, sandbox'lı) güvenlik başlıklarını rota içinde belirler.
    return [{ source: "/((?!play/).*)", headers: securityHeaders }];
  },
};

export default nextConfig;
