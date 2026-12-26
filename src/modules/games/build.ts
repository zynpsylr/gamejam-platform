import { unzipSync } from "fflate";

/** HTML5 derleme arşivi sınırları. Değerler bilinçli olarak tutucudur; değiştirirken disk ve bellek kapasitesini göz önünde bulundurun. */
export const GAME_LIMITS = {
  archiveBytes: 80 * 1024 * 1024,
  totalBytes: 250 * 1024 * 1024,
  fileBytes: 120 * 1024 * 1024,
  files: 3000,
  versionsPerGame: 30,
} as const;

/** Oyun origin'inde sunulabilecek dosya türleri. Sunucu tarafı betik veya çalıştırılabilir dosya türleri listede yoktur. */
export const GAME_CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8", json: "application/json", wasm: "application/wasm", txt: "text/plain; charset=utf-8", xml: "application/xml",
  csv: "text/csv; charset=utf-8", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  ico: "image/x-icon", bmp: "image/bmp", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", glb: "model/gltf-binary", gltf: "model/gltf+json",
  data: "application/octet-stream", pck: "application/octet-stream", bin: "application/octet-stream", mem: "application/octet-stream",
  unityweb: "application/octet-stream", br: "application/octet-stream", gz: "application/octet-stream", map: "application/json",
};

export class GameArchiveError extends Error {}

export type GameFile = { path: string; data: Uint8Array };
export type InspectedBuild = { files: GameFile[]; entryPath: string; fileCount: number; totalBytes: number };

const IGNORED = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/;
const EXECUTABLE_MAGIC = [
  [0x4d, 0x5a], // PE (MZ)
  [0x7f, 0x45, 0x4c, 0x46], // ELF
  [0xcf, 0xfa, 0xed, 0xfe], [0xce, 0xfa, 0xed, 0xfe], [0xfe, 0xed, 0xfa, 0xcf], [0xfe, 0xed, 0xfa, 0xce], [0xca, 0xfe, 0xba, 0xbe], // Mach-O
];

export function extensionOf(path: string) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Arşivdeki yol güvenli mi: göreli, `..`/gizli dosya/kontrol karakteri yok, izinli uzantı. */
export function assertSafeGamePath(path: string) {
  if (!path || path.length > 240 || path.startsWith("/") || path.includes("\\") || /[\x00-\x1f\x7f:*?"<>|]/.test(path)) throw new GameArchiveError(`Geçersiz dosya yolu: ${path.slice(0, 80)}`);
  for (const segment of path.split("/")) {
    if (!segment || segment === "." || segment === ".." || segment.startsWith(".")) throw new GameArchiveError(`Geçersiz dosya yolu: ${path.slice(0, 80)}`);
  }
  if (!GAME_CONTENT_TYPES[extensionOf(path)]) throw new GameArchiveError(`İzin verilmeyen dosya türü: ${path.slice(0, 80)}`);
}

function isExecutable(data: Uint8Array) {
  return EXECUTABLE_MAGIC.some((magic) => magic.every((byte, i) => data[i] === byte));
}

/**
 * ZIP arşivini doğrular ve açar. Boyut/sayı sınırları açılmadan önce bildirilen boyutlarla, açıldıktan sonra gerçek boyutlarla denetlenir (zip bombası).
 * Giriş dosyası: kökte veya tek bir üst klasörde `index.html`.
 */
export function inspectGameArchive(bytes: Uint8Array): InspectedBuild {
  if (bytes.length === 0 || bytes.length > GAME_LIMITS.archiveBytes) throw new GameArchiveError("Arşiv boş olamaz ve en fazla 80 MB olabilir.");
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) throw new GameArchiveError("Dosya geçerli bir ZIP arşivi olmalı.");
  let declared = 0;
  let count = 0;
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, {
      filter: (file) => {
        if (file.name.endsWith("/") || IGNORED.test(file.name)) return false;
        count += 1;
        declared += file.originalSize;
        if (count > GAME_LIMITS.files) throw new GameArchiveError("Arşivde en fazla 3000 dosya olabilir.");
        if (file.originalSize > GAME_LIMITS.fileBytes || declared > GAME_LIMITS.totalBytes) throw new GameArchiveError("Açılmış derleme en fazla 250 MB, tek dosya en fazla 120 MB olabilir.");
        assertSafeGamePath(file.name);
        return true;
      },
    });
  } catch (error) {
    if (error instanceof GameArchiveError) throw error;
    throw new GameArchiveError("ZIP arşivi açılamadı. Dosya bozuk, şifreli veya desteklenmeyen sıkıştırma kullanıyor olabilir.");
  }
  const files: GameFile[] = [];
  let total = 0;
  const seen = new Set<string>();
  for (const [path, data] of Object.entries(entries)) {
    total += data.length;
    if (data.length > GAME_LIMITS.fileBytes || total > GAME_LIMITS.totalBytes) throw new GameArchiveError("Açılmış derleme en fazla 250 MB, tek dosya en fazla 120 MB olabilir.");
    if (isExecutable(data)) throw new GameArchiveError(`Çalıştırılabilir dosya yüklenemez: ${path.slice(0, 80)}`);
    const key = path.toLowerCase();
    if (seen.has(key)) throw new GameArchiveError(`Aynı adlı birden fazla dosya var: ${path.slice(0, 80)}`);
    seen.add(key);
    files.push({ path, data });
  }
  if (!files.length) throw new GameArchiveError("Arşivde dosya bulunamadı.");
  return { files, entryPath: findEntry(files.map((f) => f.path)), fileCount: files.length, totalBytes: total };
}

export function findEntry(paths: string[]) {
  if (paths.includes("index.html")) return "index.html";
  const roots = new Set(paths.map((p) => (p.includes("/") ? p.slice(0, p.indexOf("/")) : "")));
  if (roots.size === 1 && !roots.has("")) {
    const [root] = [...roots];
    if (paths.includes(`${root}/index.html`)) return `${root}/index.html`;
  }
  throw new GameArchiveError("Arşivin kökünde (veya tek üst klasöründe) index.html bulunmalı. Oyun motorunun Web/HTML5 dışa aktarımını yükleyin.");
}
