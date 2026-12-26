import "dotenv/config";
import { processEmailBatch } from "../modules/notifications/service";
import { expireOverdueAdmissions } from "../modules/admissions/service";
import { notifyRevealedThemes } from "../modules/competition/service";
import { publishDueResults } from "../modules/jury/service";
import { publishDueAnnouncements, sendScheduledReminders } from "../modules/announcements/service";
import { runScheduledRetention } from "../modules/retention/service";
import { db } from "../lib/db";

let stopped = false;
process.on("SIGINT", () => { stopped = true; });
process.on("SIGTERM", () => { stopped = true; });
async function main() {
console.info("[mail-worker] Kalıcı e-posta kuyruğu, süresi dolan katılım davetleri, yarışma teması açıklamaları, zamanlanmış duyurular, sonuçlar ve hatırlatmalar izleniyor.");
let lastExpiry = 0;
let lastRetention = 0;
while (!stopped) {
  // Süresi dolan davetler e-posta kuyruğundan önce işlenir; bildirimleri aynı turda gönderilir.
  if (Date.now() - lastExpiry >= 60_000) {
    try { const expired = await expireOverdueAdmissions(); if (expired) console.info(`[mail-worker] ${expired} katılım davetinin süresi doldu.`); lastExpiry = Date.now(); } catch { console.error("[mail-worker] Davet süreleri kontrol edilemedi; yeniden denenecek."); }
    // Zamanı gelen yarışma temaları açıklanır (bildirim tek seferlik; sayfa ziyaretine bağlı değil).
    try { const published = await publishDueAnnouncements(); if (published) console.info(`[mail-worker] ${published} zamanlanmış duyuru yayınlandı.`); } catch { console.error("[mail-worker] Zamanlanmış duyurular işlenemedi; yeniden denenecek."); }
    try { const reminded = await sendScheduledReminders(); if (reminded) console.info(`[mail-worker] ${reminded} hatırlatma kuyruğa alındı (tekrarlar dedupe ile atlanır).`); } catch { console.error("[mail-worker] Hatırlatmalar işlenemedi; yeniden denenecek."); }
    try { const results = await publishDueResults(); if (results) console.info(`[mail-worker] ${results} etkinliğin sonuçları açıklandı.`); } catch { console.error("[mail-worker] Zamanlanmış sonuçlar işlenemedi; yeniden denenecek."); }
    try { const revealed = await notifyRevealedThemes(); if (revealed) console.info(`[mail-worker] ${revealed} etkinliğin yarışma teması açıklandı.`); } catch { console.error("[mail-worker] Tema açıklama kontrolü yapılamadı; yeniden denenecek."); }
  }
  // Kişisel veri saklama süresi: yalnızca DATA_RETENTION_MONTHS tanımlıysa, günde bir kez.
  if (Date.now() - lastRetention >= 24 * 60 * 60_000) {
    lastRetention = Date.now();
    try { const r = await runScheduledRetention(); if (r?.events.length) console.info(`[mail-worker] Saklama süresi dolan ${r.events.length} etkinlikte kişisel veriler silindi (${r.files} transkript).`); } catch { console.error("[mail-worker] Veri saklama işi tamamlanamadı; yarın yeniden denenecek."); }
  }
  try { await processEmailBatch(); } catch { console.error("[mail-worker] Kuyruk işlenemedi; yeniden denenecek."); }
  if (process.argv.includes("--once")) break;
  await new Promise(resolve => setTimeout(resolve, 2000));
}
await db.$disconnect();
}
void main().catch(() => { console.error("[mail-worker] Başlatılamadı."); process.exitCode = 1; });
