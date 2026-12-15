import "dotenv/config";
import { processEmailBatch } from "../modules/notifications/service";
import { expireOverdueAdmissions } from "../modules/admissions/service";
import { db } from "../lib/db";

let stopped = false;
process.on("SIGINT", () => { stopped = true; });
process.on("SIGTERM", () => { stopped = true; });
async function main() {
console.info("[mail-worker] Kalıcı e-posta kuyruğu ve süresi dolan katılım davetleri izleniyor.");
let lastExpiry = 0;
while (!stopped) {
  // Süresi dolan davetler e-posta kuyruğundan önce işlenir; bildirimleri aynı turda gönderilir.
  if (Date.now() - lastExpiry >= 60_000) {
    try { const expired = await expireOverdueAdmissions(); if (expired) console.info(`[mail-worker] ${expired} katılım davetinin süresi doldu.`); lastExpiry = Date.now(); } catch { console.error("[mail-worker] Davet süreleri kontrol edilemedi; yeniden denenecek."); }
  }
  try { await processEmailBatch(); } catch { console.error("[mail-worker] Kuyruk işlenemedi; yeniden denenecek."); }
  if (process.argv.includes("--once")) break;
  await new Promise(resolve => setTimeout(resolve, 2000));
}
await db.$disconnect();
}
void main().catch(() => { console.error("[mail-worker] Başlatılamadı."); process.exitCode = 1; });
