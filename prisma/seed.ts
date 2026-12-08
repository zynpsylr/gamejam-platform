/**
 * Güvenli demo verisi: yalnızca SENTETİK kişiler ve etkinlikler oluşturur (gerçek öğrenci verisi yok).
 * Tekrar çalıştırılabilir (upsert). Üretim ortamında çalışmayı reddeder.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient, type EventPhase, type EventPublishStatus, type Role } from "../src/generated/prisma/client";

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
  theme: { primaryColor: string; accentColor: string };
  quotas: { programmerQuota: number; designerQuota: number };
};

async function upsertEvent(e: SeedEvent, createdById: string) {
  const data = {
    name: e.name,
    year: e.year,
    summary: e.summary,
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
  if ((await db.eventFaq.count({ where: { eventId: event.id } })) === 0) {
    await db.eventFaq.createMany({
      data: [
        { eventId: event.id, sortOrder: 1, question: "Kimler başvurabilir?", answer: "Üniversitenin tüm fakülte ve yüksekokullarında kayıtlı öğrenciler başvurabilir." },
        { eventId: event.id, sortOrder: 2, question: "Daha önce oyun geliştirmiş olmam gerekiyor mu?", answer: "Hayır. Eğitimler temel seviyeden başlar." },
      ],
    });
  }
  return event;
}

async function member(eventId: string, userId: string, role: Role) {
  await db.eventMembership.upsert({
    where: { eventId_userId_role: { eventId, userId, role } },
    update: {},
    create: { eventId, userId, role },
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
      theme: { primaryColor: "#5b3df5", accentColor: "#ffc83d" },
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
      theme: { primaryColor: "#0f8a7e", accentColor: "#ff7a45" },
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
      theme: { primaryColor: "#c8332b", accentColor: "#1c1a3a" },
      quotas: { programmerQuota: 25, designerQuota: 10 },
    },
    admin.id,
  );

  await member(open.id, organizerA.id, "ORGANIZER");
  await member(running.id, organizerA.id, "ORGANIZER");
  await member(archived.id, organizerB.id, "ORGANIZER");
  await member(running.id, instructor.id, "INSTRUCTOR");
  await member(open.id, instructor.id, "INSTRUCTOR");
  await member(running.id, jury.id, "JURY");

  console.info("Seed tamamlandı: 5 sentetik kullanıcı, 3 etkinlik (başvuruda, eğitimde, arşivlenmiş).");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
