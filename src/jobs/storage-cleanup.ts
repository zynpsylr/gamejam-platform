import "dotenv/config";
import { db } from "../lib/db";
import { cleanupOrphanFiles } from "../modules/retention/service";

/** npm run storage:cleanup            → sahipsiz dosyaları listeler
 *  npm run storage:cleanup -- --apply → listelenenleri siler */
async function main() {
  const apply = process.argv.includes("--apply");
  const { orphans } = await cleanupOrphanFiles({ apply });
  for (const key of orphans) console.info(key);
  console.info(`${orphans.length} sahipsiz dosya ${apply ? "silindi" : "bulundu; silmek için: npm run storage:cleanup -- --apply"}.`);
}
void main().catch((error) => { console.error("Depo temizliği tamamlanamadı.", error); process.exitCode = 1; }).finally(() => db.$disconnect());
