import "server-only";
import { expireOverdueAdmissions } from "@/modules/admissions/service";
import { publishDueAnnouncements, sendScheduledReminders } from "@/modules/announcements/service";
import { notifyRevealedThemes } from "@/modules/competition/service";
import { publishDueResults } from "@/modules/jury/service";
import { runScheduledRetention } from "@/modules/retention/service";
import { removeAbandonedUploads } from "@/modules/direct-uploads/service";

/** Zamana bağlı işler. Sürekli işçi (email-worker.ts) dakikada bir, Vercel'de /api/cron/due çağırır; hepsi yeniden çalıştırılabilir. */
const DUE_JOBS: [name: string, run: () => Promise<number>][] = [
  ["süresi dolan katılım daveti", () => expireOverdueAdmissions()],
  ["yayınlanan zamanlanmış duyuru", () => publishDueAnnouncements()],
  ["kuyruğa alınan hatırlatma", () => sendScheduledReminders()],
  ["sonuçları açıklanan etkinlik", () => publishDueResults()],
  ["teması açıklanan etkinlik", () => notifyRevealedThemes()],
];

const DAILY_JOBS: typeof DUE_JOBS = [
  // Yalnızca DATA_RETENTION_MONTHS tanımlıysa çalışır.
  ["kişisel verileri silinen etkinlik", async () => (await runScheduledRetention())?.events.length ?? 0],
  ["yarım kalan yükleme", () => removeAbandonedUploads()],
];

/** Bir işin hatası diğerlerini durdurmaz; sonraki turda yeniden denenir. Dönen değer başarısız iş sayısıdır. */
async function runAll(jobs: typeof DUE_JOBS) {
  let failed = 0;
  for (const [name, run] of jobs) {
    try {
      const count = await run();
      if (count) console.info(`[jobs] ${count} ${name}.`);
    } catch (error) {
      failed += 1;
      console.error(`[jobs] İş tamamlanamadı (${name}); yeniden denenecek.`, error instanceof Error ? error.name : "");
    }
  }
  return failed;
}
export const runDueJobs = () => runAll(DUE_JOBS);
export const runDailyJobs = () => runAll(DAILY_JOBS);
