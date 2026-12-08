import "dotenv/config";
import { processEmailBatch } from "../modules/notifications/service";
import { db } from "../lib/db";
import { cleanupPendingApplications } from "../modules/applications/pending";

let stopped = false;
process.on("SIGINT", () => { stopped = true; });
process.on("SIGTERM", () => { stopped = true; });
async function main() {
let lastCleanup = 0;
console.info("[mail-worker] Kalıcı e-posta kuyruğu dinleniyor.");
while (!stopped) {
  try { await processEmailBatch(); } catch { console.error("[mail-worker] Kuyruk işlenemedi; yeniden denenecek."); }
  if (Date.now() - lastCleanup > 60_000) {
    try { await cleanupPendingApplications(); lastCleanup = Date.now(); } catch { console.error("[mail-worker] Geçici başvuru temizliği yeniden denenecek."); }
  }
  if (process.argv.includes("--once")) break;
  await new Promise(resolve => setTimeout(resolve, 2000));
}
await db.$disconnect();
}
void main().catch(() => { console.error("[mail-worker] Başlatılamadı."); process.exitCode = 1; });
