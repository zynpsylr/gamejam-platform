import "dotenv/config";
import { processEmailBatch } from "../modules/notifications/service";
import { expireOverdueAdmissions } from "../modules/admissions/service";
import { notifyRevealedThemes } from "../modules/competition/service";
import { db } from "../lib/db";

let stopped = false;
process.on("SIGINT", () => { stopped = true; });
process.on("SIGTERM", () => { stopped = true; });
async function main() {
console.info("[mail-worker] Kalıcı e-posta kuyruğu, süresi dolan katılım davetleri ve yarışma teması açıklamaları izleniyor.");
let lastExpiry = 0;
while (!stopped) {
  // Süresi dolan davetler e-posta kuyruğundan önce işlenir; bildirimleri aynı turda gönderilir.
  if (Date.now() - lastExpiry >= 60_000) {
    try { const expired = await expireOverdueAdmissions(); if (expired) console.info(`[mail-worker] ${expired} katılım davetinin süresi doldu.`); lastExpiry = Date.now(); } catch { console.error("[mail-worker] Davet süreleri kontrol edilemedi; yeniden denenecek."); }
    // Zamanı gelen yarışma temaları açıklanır (bildirim tek seferlik; sayfa ziyaretine bağlı değil).
    try { const revealed = await notifyRevealedThemes(); if (revealed) console.info(`[mail-worker] ${revealed} etkinliğin yarışma teması açıklandı.`); } catch { console.error("[mail-worker] Tema açıklama kontrolü yapılamadı; yeniden denenecek."); }
  }
  try { await processEmailBatch(); } catch { console.error("[mail-worker] Kuyruk işlenemedi; yeniden denenecek."); }
  if (process.argv.includes("--once")) break;
  await new Promise(resolve => setTimeout(resolve, 2000));
}
await db.$disconnect();
}
void main().catch(() => { console.error("[mail-worker] Başlatılamadı."); process.exitCode = 1; });
