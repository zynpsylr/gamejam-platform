import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedAcademicCatalog, seedApplicationForm } from "./application-defaults";

async function main() {
  // Liste ve eksik form alanları üretimde de güvenle eklenir; başvuruları topluca açmak yalnızca yerel kolaylıktır.
  if (process.env.APP_ENV === "production" && process.argv.includes("--enable-open-events")) throw new Error("--enable-open-events üretimde kullanılamaz; başvuruları yönetim panelinden açın.");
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
void main().catch((error) => { console.error("Akademik liste hazırlanamadı.", error instanceof Error ? error.message : ""); process.exitCode = 1; });
