import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedAcademicCatalog, seedApplicationForm } from "./application-defaults";

async function main() {
  if (process.env.APP_ENV === "production") throw new Error("Bu başlangıç komutu üretim için değildir; yönetim panelini kullanın.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL tanımlı olmalı.");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    await seedAcademicCatalog(db);
    for (const event of await db.event.findMany({ select: { id: true, publishStatus: true, phase: true } })) {
      const enable = process.argv.includes("--enable-open-events") && event.publishStatus === "PUBLISHED" && event.phase === "APPLICATION";
      await seedApplicationForm(db, event.id, enable);
      if (enable) await db.$transaction(async tx => {
        const changed = await tx.applicationSettings.updateMany({ where: { eventId: event.id, isEnabled: false }, data: { isEnabled: true } });
        if (changed.count) await tx.auditLog.create({ data: { eventId: event.id, action: "application.local_bootstrap_enabled", entityType: "ApplicationSettings", entityId: event.id } });
      });
    }
    console.info("Akademik liste ve eksik form alanları hazır. İstenen yerel başvuru açma ayarı uygulandı; başvurular ve dosyalar korundu.");
  } finally { await db.$disconnect(); }
}
void main().catch(() => { console.error("Akademik liste hazırlanamadı."); process.exitCode = 1; });
