/**
 * Güvenli demo verisi: yalnızca SENTETİK kişiler ve etkinlikler oluşturur (gerçek öğrenci verisi yok).
 * Tekrar çalıştırılabilir (upsert). Üretim ortamında çalışmayı reddeder.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { seedAcademicCatalog, seedApplicationForm } from "./application-defaults";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient, type EventDisplayFont, type EventPhase, type EventPublishStatus, type Role } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Seed üretim ortamında çalıştırılamaz.");
  process.exit(1);
}

const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL || !SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
  console.error("DATABASE_URL, SEED_ADMIN_EMAIL ve SEED_ADMIN_PASSWORD tanımlı olmalı (.env).");
  process.exit(1);
}
if (SEED_ADMIN_PASSWORD.length < 10) {
  console.error("SEED_ADMIN_PASSWORD en az 10 karakter olmalı.");
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const at = (days: number, hourUtc = 7) => {
  const d = new Date(now + days * DAY);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d;
};

async function upsertUser(email: string, name: string, password: string, globalRoles: Role[] = []) {
  const user = await db.user.upsert({
    where: { email },
    update: { name },
    create: { email, name, emailVerified: true },
  });
  const hash = await hashPassword(password);
  const account = await db.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (account) await db.account.update({ where: { id: account.id }, data: { password: hash } });
  else await db.account.create({ data: { userId: user.id, providerId: "credential", accountId: user.id, password: hash } });
  for (const role of globalRoles) {
    await db.userRole.upsert({ where: { userId_role: { userId: user.id, role } }, update: {}, create: { userId: user.id, role } });
  }
  return user;
}

type SeedEvent = {
  slug: string;
  name: string;
  year: number;
  summary: string;
  location: string;
  publishStatus: EventPublishStatus;
  phase: EventPhase;
  dates: { applicationOpensAt: Date; applicationClosesAt: Date; startsAt: Date; endsAt: Date };
  description?: string;
  theme: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    surfaceColor: string;
    textColor: string;
    displayFont?: EventDisplayFont;
  };
  quotas: { programmerQuota: number; designerQuota: number };
};

async function upsertEvent(e: SeedEvent, createdById: string) {
  const data = {
    name: e.name,
    year: e.year,
    summary: e.summary,
    description: e.description ?? null,
    location: e.location,
    publishStatus: e.publishStatus,
    phase: e.phase,
    ...e.dates,
    publishedAt: e.publishStatus === "DRAFT" ? null : e.dates.applicationOpensAt,
    archivedAt: e.publishStatus === "ARCHIVED" ? e.dates.endsAt : null,
  };
  const event = await db.event.upsert({ where: { slug: e.slug }, update: data, create: { slug: e.slug, createdById, ...data } });
  await db.eventSettings.upsert({
    where: { eventId: event.id },
    update: e.quotas,
    create: { eventId: event.id, ...e.quotas, contactEmail: "kamp@example.edu.tr" },
  });
  await db.eventTheme.upsert({ where: { eventId: event.id }, update: e.theme, create: { eventId: event.id, ...e.theme } });
  // SSS: eksik olan sorular eklenir (aynı soru ikinci kez eklenmez; yönetim panelinde yapılan düzenlemeler korunur).
  const faqs = [
    { sortOrder: 1, question: "Kimler başvurabilir?", answer: "Üniversitenin tüm fakülte ve yüksekokullarında kayıtlı öğrenciler başvurabilir." },
    { sortOrder: 2, question: "Daha önce oyun geliştirmiş olmam gerekiyor mu?", answer: "Hayır. Eğitimler temel seviyeden başlar." },
    { sortOrder: 3, question: "Takımlar nasıl oluşuyor?", answer: "Eğitim kampının sonunda programcı ve tasarımcı katılımcılardan karma takımlar oluşturulur." },
    { sortOrder: 4, question: "Başvuru sonuçları nasıl duyurulur?", answer: "Değerlendirme tamamlandığında sonuçlar başvuruda kullanılan e-posta adresine bildirilir." },
  ];
  const existing = new Set((await db.eventFaq.findMany({ where: { eventId: event.id }, select: { question: true } })).map((f) => f.question));
  const missing = faqs.filter((f) => !existing.has(f.question));
  if (missing.length) await db.eventFaq.createMany({ data: missing.map((f) => ({ eventId: event.id, ...f })) });
  return event;
}

/** isPublic: sentetik kişinin ana sayfada gösterilmesine izin verildi mi (demo için). */
async function member(eventId: string, userId: string, role: Role, isPublic = false) {
  await db.eventMembership.upsert({
    where: { eventId_userId_role: { eventId, userId, role } },
    update: { isPublic },
    create: { eventId, userId, role, isPublic },
  });
}

async function main() {
  const password = SEED_ADMIN_PASSWORD!;
  const admin = await upsertUser(SEED_ADMIN_EMAIL!.toLowerCase(), "Sistem Yöneticisi", password, ["SYSTEM_ADMIN"]);
  // Demo kullanıcıları sentetiktir ve .test alan adını kullanır; aynı geliştirme şifresiyle giriş yapar.
  const organizerA = await upsertUser("organizator.ayse@kamp.test", "Ayşe Organizatör", password);
  const organizerB = await upsertUser("organizator.mert@kamp.test", "Mert Organizatör", password);
  const instructor = await upsertUser("egitmen.deniz@kamp.test", "Deniz Eğitmen", password);
  const jury = await upsertUser("juri.ece@kamp.test", "Ece Jüri", password);

  const open = await upsertEvent(
    {
      slug: "oyun-gelistirme-kampi-2027",
      name: "Oyun Geliştirme Kampı 2027",
      year: 2027,
      summary: "Programcı ve tasarımcıların birlikte eğitim alıp Game Jam ile oyun ürettiği kamp. Başvurular açık.",
      location: "Balıkesir Üniversitesi Çağış Yerleşkesi",
      publishStatus: "PUBLISHED",
      phase: "APPLICATION",
      dates: { applicationOpensAt: at(-5), applicationClosesAt: at(20), startsAt: at(35), endsAt: at(49) },
      description:
        "Kamp iki bölümden oluşur. Önce programcı ve tasarımcı katılımcılar oyun motoru, oyun tasarımı ve piksel sanat eğitimlerine katılır; ardından karma takımlar kurulur ve Game Jam'de sınırlı sürede oynanabilir bir oyun geliştirilir.\n\nDaha önce oyun geliştirmiş olmak gerekmez. Eğitimler temel seviyeden başlar ve takımlar eğitmenlerin desteğiyle çalışır.",
      theme: { primaryColor: "#12DDE3", secondaryColor: "#0957B8", accentColor: "#A3F34B", backgroundColor: "#07152F", surfaceColor: "#0C2850", textColor: "#F4F8FF" },
      quotas: { programmerQuota: 30, designerQuota: 15 },
    },
    admin.id,
  );
  const running = await upsertEvent(
    {
      slug: "kis-game-jam-2026",
      name: "Kış Game Jam 2026",
      year: 2026,
      summary: "Eğitim haftaları süren ve 48 saatlik Game Jam ile biten kış dönemi etkinliği.",
      location: "Mühendislik Fakültesi",
      publishStatus: "PUBLISHED",
      phase: "TRAINING",
      dates: { applicationOpensAt: at(-60), applicationClosesAt: at(-40), startsAt: at(-10), endsAt: at(15) },
      theme: { primaryColor: "#8FD3FF", secondaryColor: "#3A4FC4", accentColor: "#FFB347", backgroundColor: "#0E1233", surfaceColor: "#1C2257", textColor: "#F2F4FF", displayFont: "TINY_5" },
      quotas: { programmerQuota: 20, designerQuota: 10 },
    },
    admin.id,
  );
  const archived = await upsertEvent(
    {
      slug: "oyun-gelistirme-kampi-2025",
      name: "Oyun Geliştirme Kampı 2025",
      year: 2025,
      summary: "Tamamlanmış ve arşivlenmiş ilk kamp.",
      location: "Balıkesir Üniversitesi Çağış Yerleşkesi",
      publishStatus: "ARCHIVED",
      phase: "COMPLETED",
      dates: { applicationOpensAt: at(-400), applicationClosesAt: at(-380), startsAt: at(-360), endsAt: at(-340) },
      theme: { primaryColor: "#FF8A3D", secondaryColor: "#8A2D1F", accentColor: "#FFD23F", backgroundColor: "#1A0F1F", surfaceColor: "#33192E", textColor: "#FFF4E8", displayFont: "JERSEY_10" },
      quotas: { programmerQuota: 25, designerQuota: 10 },
    },
    admin.id,
  );

  await member(open.id, organizerA.id, "ORGANIZER", true);
  await seedAcademicCatalog(db);
  await seedApplicationForm(db, open.id, true);
  await seedApplicationForm(db, running.id);
  await seedApplicationForm(db, archived.id);
  await member(running.id, organizerA.id, "ORGANIZER");
  await member(archived.id, organizerB.id, "ORGANIZER");
  await member(running.id, instructor.id, "INSTRUCTOR");
  await member(open.id, instructor.id, "INSTRUCTOR", true);
  await member(running.id, jury.id, "JURY");

  console.info("Seed tamamlandı: 5 sentetik kullanıcı, 3 etkinlik (başvuruda, eğitimde, arşivlenmiş).");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
