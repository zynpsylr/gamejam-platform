import "dotenv/config";
import { parseArgs } from "node:util";
import { z } from "zod";
import { db } from "../lib/db";
import { AppError } from "../lib/errors";
import { bootstrapAdmin } from "../modules/users/service";

/** İlk sistem yöneticisi: npm run admin:create -- --email ad@kurum.edu.tr --name "Ad Soyad" */
async function main() {
  const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" } } });
  const { user, activationUrl, hours } = await bootstrapAdmin(values);
  console.info(`Sistem yöneticisi oluşturuldu: ${user.email}`);
  console.info(`Şifre belirleme bağlantısı (${hours} saat geçerli, tek kullanımlık; kimseyle paylaşmayın):\n${activationUrl}`);
}
void main().catch((error) => {
  if (error instanceof z.ZodError) console.error('Kullanım: npm run admin:create -- --email ad@kurum.edu.tr --name "Ad Soyad"\n' + error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n"));
  else if (error instanceof AppError) console.error(error.message);
  else console.error("Yönetici oluşturulamadı.", error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
