import "dotenv/config";
import { processEmailBatch } from "../modules/notifications/service";
import { runDailyJobs, runDueJobs } from "./scheduled";
import { db } from "../lib/db";

let stopped = false;
process.on("SIGINT", () => { stopped = true; });
process.on("SIGTERM", () => { stopped = true; });
async function main() {
  console.info("[mail-worker] Kalıcı e-posta kuyruğu, süresi dolan katılım davetleri, yarışma teması açıklamaları, zamanlanmış duyurular, sonuçlar ve hatırlatmalar izleniyor.");
  let lastDue = 0;
  let lastDaily = 0;
  while (!stopped) {
    // Süresi gelen işler e-posta kuyruğundan önce çalışır; bildirimleri aynı turda gönderilir.
    if (Date.now() - lastDue >= 60_000) {
      lastDue = Date.now();
      await runDueJobs();
    }
    if (Date.now() - lastDaily >= 24 * 60 * 60_000) {
      lastDaily = Date.now();
      await runDailyJobs();
    }
    try { await processEmailBatch(); } catch { console.error("[mail-worker] Kuyruk işlenemedi; yeniden denenecek."); }
    if (process.argv.includes("--once")) break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  await db.$disconnect();
}
void main().catch(() => { console.error("[mail-worker] Başlatılamadı."); process.exitCode = 1; });
