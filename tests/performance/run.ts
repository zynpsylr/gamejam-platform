/**
 * Yük ölçümü: ayrı test veritabanına büyük sentetik veri ekler, üretim derlemesini başlatır ve sayfaları eşzamanlı isteklerle ölçer.
 * Önce `npm run build`, sonra `npm run test:perf`. Yalnızca adı _test ile biten veritabanında çalışır; içindeki veriyi SİLER.
 * Sonuç tablosu ekrana yazılır (docs/PERFORMANCE_REPORT.md bu çıktıdan hazırlanır).
 */
import { spawn } from "node:child_process";
import { cpus } from "node:os";
import { config } from "dotenv";
import pg from "pg";

config({ path: process.env.E2E_ENV_FILE ?? ".env.test", override: true, quiet: true });

const BASE = process.env.APP_URL ?? "http://localhost:3100";
const REQUESTS = Number(process.env.PERF_REQUESTS ?? 200);
const CONCURRENCY = Number(process.env.PERF_CONCURRENCY ?? 20);
const APPLICATIONS = 5000;
const GAMES = 300;

async function bulkData(db: pg.Client) {
  const slug = async (value: string) => (await db.query<{ id: string }>("SELECT id FROM events WHERE slug = $1", [value])).rows[0].id;
  const [open, archived] = [await slug("oyun-gelistirme-kampi-2027"), await slug("oyun-gelistirme-kampi-2025")];
  await db.query(`INSERT INTO applications (id, "eventId", email, "emailVerifiedAt", "fullName", "studentNumber", phone, "facultyId", "departmentName", grade, gpa, category, technologies, "createdAt", "updatedAt")
    SELECT gen_random_uuid(), $1, 'yuk' || n || '@kamp.test', now(), 'Yük Testi ' || n, (300000000 + n)::text, '05550000000', (SELECT id FROM faculties ORDER BY name LIMIT 1), 'Bilgisayar Mühendisliği', 1 + n % 4, 2 + (n % 200) / 100.0,
      (CASE WHEN n % 3 = 0 THEN 'DESIGNER' ELSE 'PROGRAMMER' END)::"ApplicationCategory", 'JavaScript', now() - n * interval '1 minute', now() FROM generate_series(1, ${APPLICATIONS}) n`, [open]);
  // Oyunlar gerçekçi biçimde 20 geçmiş etkinliğe dağıtılır (etkinlik başına 15 takım).
  await db.query(`INSERT INTO events (id, slug, name, year, "publishStatus", phase, "applicationOpensAt", "applicationClosesAt", "startsAt", "endsAt", "teamsPublishedAt", "resultsPublishedAt", "updatedAt")
    SELECT gen_random_uuid(), 'yuk-etkinligi-' || n, 'Yük Etkinliği ' || n, year, 'ARCHIVED', phase, "applicationOpensAt", "applicationClosesAt", "startsAt", "endsAt", "teamsPublishedAt", "resultsPublishedAt", now() FROM events, generate_series(1, 20) n WHERE events.id = $1`, [archived]);
  await db.query(`INSERT INTO teams (id, "eventId", number, name, "updatedAt") SELECT gen_random_uuid(), e.id, 1000 + n, 'Yük Takımı ' || n, now() FROM events e, generate_series(1, ${GAMES / 20}) n WHERE e.slug LIKE 'yuk-etkinligi-%'`);
  await db.query(`INSERT INTO games (id, "eventId", "teamId", title, summary, genre, "updatedAt") SELECT gen_random_uuid(), "eventId", id, 'Yük Oyunu ' || number, 'Sentetik kayıt', 'Bulmaca', now() FROM teams WHERE number > 1000`);
  await db.query(`INSERT INTO game_versions (id, "gameId", number, "entryPath", "fileCount", "totalBytes", "archiveBytes", checksum) SELECT gen_random_uuid(), id, 1, 'index.html', 1, 1, 1, 'yuk' FROM games WHERE "finalVersionId" IS NULL AND title LIKE 'Yük Oyunu%'`);
  await db.query(`UPDATE games g SET "finalVersionId" = v.id, "submittedAt" = now() - interval '2 years', "publishStatus" = 'APPROVED', "publishedAt" = now() - interval '2 years' FROM game_versions v WHERE v."gameId" = g.id AND g.title LIKE 'Yük Oyunu%'`);
  await db.query("ANALYZE");
  return { open };
}

async function signIn() {
  const response = await fetch(BASE + "/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD }) });
  if (!response.ok) throw new Error("Giriş yapılamadı: " + response.status);
  return response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

/** Yanıtın tamamı (akışla gelen bölümler dahil) okunana kadar geçen süre ölçülür. */
async function measure(name: string, path: string, expected: string, cookie?: string) {
  const headers = cookie ? { cookie } : undefined;
  const request = async () => {
    const start = performance.now();
    const response = await fetch(BASE + path, { headers, redirect: "manual" });
    const body = await response.text();
    return { ms: performance.now() - start, ok: response.status === 200 && body.includes(expected), kb: body.length / 1024 };
  };
  for (let i = 0; i < 3; i++) await request();
  const results: Awaited<ReturnType<typeof request>>[] = [];
  let left = REQUESTS;
  const start = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => { while (left-- > 0) results.push(await request()); }));
  const seconds = (performance.now() - start) / 1000;
  const sorted = results.map((r) => r.ms).sort((a, b) => a - b);
  const at = (q: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]);
  return { name, p50: at(0.5), p95: at(0.95), max: Math.round(sorted.at(-1)!), rps: Math.round(REQUESTS / seconds), kb: Math.round(results[0].kb), errors: results.filter((r) => !r.ok).length };
}

async function main() {
  if (!/_test(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Yük ölçümü yalnızca _test veritabanında çalışır.");
  const { default: prepare } = await import("../e2e/global-setup");
  await prepare();
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const ids = await bulkData(db);
  await db.end();

  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", new URL(BASE).port], { stdio: "ignore", env: process.env });
  try {
    for (let i = 0; ; i++) {
      if (await fetch(BASE + "/login").then((r) => r.ok, () => false)) break;
      if (i > 60) throw new Error("Sunucu başlamadı (önce npm run build).");
      await new Promise((r) => setTimeout(r, 500));
    }
    const cookie = await signIn();
    const admin = "/admin/events/" + ids.open;
    const rows = [
      await measure("Ana sayfa", "/", "Oyun Geliştirme Kampı"),
      await measure("Etkinlik listesi", "/events", "Oyun Geliştirme Kampı"),
      await measure("Arşiv etkinlik sayfası", "/events/oyun-gelistirme-kampi-2025", "Birincilik"),
      await measure(`Oyun galerisi (${GAMES}+ oyun)`, "/games", "Kum Saati Feneri"),
      await measure("Oyun galerisi, tür filtresi ve 5. sayfa", "/games?genre=Bulmaca&page=5", "Yük Oyunu"),
      await measure(`Başvuru yönetimi (${APPLICATIONS}+ başvuru)`, admin + "/applications", "Yük Testi", cookie),
      await measure("Başvuru arama", admin + "/applications?q=4321", "Yük Testi 4321", cookie),
      await measure("Aday sıralaması", admin + "/applications/ranking", "Yük Testi", cookie),
      await measure("Etkinlik raporu", admin + "/reports", "Başvuru", cookie),
    ];
    console.info(`\n${REQUESTS} istek, ${CONCURRENCY} eşzamanlı · Node ${process.version} · ${cpus().length} çekirdek\n`);
    console.info("| Sayfa | Ortanca (ms) | p95 (ms) | En yavaş (ms) | İstek/sn | Yanıt (KB) | Hata |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
    for (const r of rows) console.info(`| ${r.name} | ${r.p50} | ${r.p95} | ${r.max} | ${r.rps} | ${r.kb} | ${r.errors} |`);
    if (rows.some((r) => r.errors)) process.exitCode = 1;
  } finally {
    server.kill();
  }
}

void main().catch((error) => { console.error(error); process.exitCode = 1; });
