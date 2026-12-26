import "dotenv/config";
import { db } from "../lib/db";
import { env } from "../lib/env";
import { applyRetention } from "../modules/retention/service";

/** npm run retention            → yalnızca sayar, hiçbir şeyi değiştirmez
 *  npm run retention -- --apply → kişisel verileri geri alınamaz biçimde siler */
async function main() {
  const months = env().DATA_RETENTION_MONTHS;
  if (!months) {
    console.error("DATA_RETENTION_MONTHS tanımlı değil; otomatik silme kapalı. Önce kurumun saklama süresini .env dosyasına yazın.");
    process.exitCode = 1;
    return;
  }
  const apply = process.argv.includes("--apply");
  const r = await applyRetention(months, { dryRun: !apply });
  console.info(`${apply ? "Silindi" : "Silinecek (deneme, hiçbir şey değişmedi)"} · ${r.cutoff.toISOString().slice(0, 10)} tarihinden önce biten etkinlikler`);
  for (const e of r.events) console.info(`- ${e.name}: ${e.applications} başvuru`);
  console.info(`Transkript: ${r.files} · Eski e-posta kaydı: ${r.emails}`);
  if (!apply) console.info("Uygulamak için: npm run retention -- --apply");
}
void main().catch((error) => { console.error("Veri saklama işi tamamlanamadı.", error); process.exitCode = 1; }).finally(() => db.$disconnect());
