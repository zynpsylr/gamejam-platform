/**
 * Güvenli demo verisi: yalnızca SENTETİK kişiler ve etkinlikler oluşturur (gerçek öğrenci verisi yok).
 * Tekrar çalıştırılabilir (upsert). Üretim ortamında çalışmayı reddeder.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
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

/** Eğitimdeki etkinlik için örnek program: tamamlanmış bir eğitim (yoklama + onaylı hakediş) ve yaklaşan bir eğitim. Tekrar çalıştırılabilir. */
async function seedTrainingCamp(eventId: string, organizerId: string, instructorId: string, assistantId: string, participantIds: string[]) {
  const hour = 3_600_000;
  const plan = [
    { title: "Godot ile 2D oyun temelleri", start: at(-3), status: "COMPLETED" as const, location: "Lab 1" },
    { title: "Piksel sanat ve animasyon", start: new Date(at(2).getTime() + 10 * hour), status: "SCHEDULED" as const, location: "Tasarım Atölyesi" },
  ];
  for (const item of plan) {
    const existing = await db.training.findFirst({ where: { eventId, title: item.title }, select: { id: true } });
    if (existing) continue;
    const training = await db.training.create({
      data: {
        eventId, title: item.title, location: item.location, status: item.status,
        description: "Sentetik demo eğitimi.", startsAt: item.start, endsAt: new Date(item.start.getTime() + 3 * hour),
        instructors: { create: [{ userId: instructorId, role: "INSTRUCTOR" }, { userId: assistantId, role: "ASSISTANT_INSTRUCTOR" }] },
        materials: { create: [{ title: "Ders notları", url: "https://docs.godotengine.org/", createdById: instructorId }] },
      },
    });
    if (item.status !== "COMPLETED") continue;
    const session = await db.attendanceSession.create({ data: { trainingId: training.id, title: "Ders", startsAt: item.start, createdById: instructorId } });
    const statuses = ["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const;
    for (const [i, userId] of participantIds.entries()) {
      await db.attendance.create({ data: { sessionId: session.id, userId, status: statuses[i % 4], method: "MANUAL", history: { create: { toStatus: statuses[i % 4], method: "MANUAL", changedById: instructorId } } } });
    }
    await db.instructorRate.createMany({ data: [{ eventId, userId: instructorId, hourlyRate: "750.00", createdById: organizerId }, { eventId, userId: assistantId, hourlyRate: "400.00", createdById: organizerId }] });
    const approval = await db.trainingDurationApproval.create({ data: { trainingId: training.id, instructorId, reportedMinutes: 180, status: "APPROVED", approvedMinutes: 180, reviewedById: organizerId, reviewedAt: new Date() } });
    await db.instructorPayment.create({ data: { eventId, userId: instructorId, trainingId: training.id, approvalId: approval.id, minutes: 180, hourlyRate: "750.00", amount: "2250.00" } });
    await db.trainingDurationApproval.create({ data: { trainingId: training.id, instructorId: assistantId, reportedMinutes: 170, instructorNote: "Son 10 dakikaya katılamadım." } });
  }
}

/** Yaratıcı girdiler ve yayınlanmış iki takım (her biri 1 programcı + 1 tasarımcı). Takım varsa dokunmaz. */
async function seedTeams(eventId: string, organizerId: string, participantIds: string[]) {
  await db.eventSettings.update({ where: { eventId }, data: { teamCount: 2, programmersPerTeam: 1, designersPerTeam: 1 } });
  if (!(await db.creativeInputField.count({ where: { eventId } }))) {
    await db.creativeInputField.createMany({ data: [
      { eventId, label: "Kavram 1", type: "TEXT", sortOrder: 10 }, { eventId, label: "Kavram 2", type: "TEXT", sortOrder: 20 },
      { eventId, label: "Renk 1", type: "COLOR", sortOrder: 30 }, { eventId, label: "Renk 2", type: "COLOR", sortOrder: 40 },
      { eventId, label: "Cümle", type: "SENTENCE", sortOrder: 50 },
    ] });
  }
  if (await db.team.count({ where: { eventId } })) return;
  const fields = await db.creativeInputField.findMany({ where: { eventId }, orderBy: { sortOrder: "asc" } });
  const samples = [["Kar", "Fener", "#8FD3FF", "#FFB347", "Işık söndüğünde dünya değişir."], ["Robot", "Bahçe", "#3A4FC4", "#7BD389", "Her adımda bir çiçek açar."], ["Zaman", "Kedi", "#F25F5C", "#FFE066", "Saat geri sayınca kedi büyür."], ["Ada", "Rüzgar", "#247BA0", "#F2F4FF", "Rüzgar yön değiştirdikçe ada döner."]];
  for (const [i, userId] of participantIds.entries()) {
    for (const [j, f] of fields.entries()) await db.creativeInput.upsert({ where: { fieldId_userId: { fieldId: f.id, userId } }, update: {}, create: { fieldId: f.id, userId, value: samples[i % 4][j] } });
  }
  const generation = await db.teamGeneration.create({ data: { eventId, seed: 2026, status: "FINALIZED", finalizedAt: new Date(), createdById: organizerId, rules: { teamCount: 2, programmersPerTeam: 1, designersPerTeam: 1 }, assignment: { teams: [], unassigned: [] } } });
  // katilimci1 (P) + katilimci2 (D) → Takım 1; katilimci3 (P) + katilimci4 (D) → Takım 2
  for (const n of [1, 2]) {
    await db.team.create({ data: { eventId, generationId: generation.id, number: n, name: n === 1 ? "Kar Fenerleri" : "Saat Kedileri", members: { create: [0, 1].map((k) => ({ eventId, userId: participantIds[(n - 1) * 2 + k], category: k === 0 ? "PROGRAMMER" as const : "DESIGNER" as const, changedById: organizerId })) } } });
  }
  await db.event.update({ where: { id: eventId }, data: { teamsPublishedAt: new Date() } });
}

/** Kamp takvimi ve yarışma: tema yarın açıklanır (şimdilik gizli); örnek görev, Devlog ve destek talebi. Tekrar çalıştırılabilir. */
async function seedCompetition(eventId: string, participantIds: string[], instructorId: string) {
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId }, select: { competitionStartsAt: true } });
  if (!event.competitionStartsAt) {
    await db.event.update({ where: { id: eventId }, data: { trainingStartsAt: at(-10), trainingEndsAt: at(0), creativeInputDeadline: at(-2), competitionStartsAt: at(1), competitionEndsAt: at(3), submissionDeadline: new Date(at(3).getTime() + 3_600_000), juryStartsAt: at(4), juryEndsAt: at(6), resultsAt: at(7) } });
  }
  await db.competition.upsert({ where: { eventId }, update: {}, create: { eventId, theme: "Kayıp Işık", themeDescription: "Karanlık bir dünyada ışığı geri getir.", rules: "Oyun 48 saat içinde takım tarafından geliştirilir.\nHazır varlıklar lisansına uygun kullanılmalı ve belirtilmelidir." } });
  const team = await db.team.findFirst({ where: { eventId, number: 1 }, select: { id: true } });
  if (!team || (await db.teamTask.count({ where: { teamId: team.id } }))) return;
  await db.teamTask.createMany({ data: [
    { teamId: team.id, title: "Oyuncu hareketi", assigneeId: participantIds[0], status: "IN_PROGRESS", createdById: participantIds[0] },
    { teamId: team.id, title: "Fener sprite'ı", assigneeId: participantIds[1], status: "TODO", createdById: participantIds[0] },
  ] });
  await db.devlog.create({ data: { teamId: team.id, authorId: participantIds[1], title: "Hazırlık", body: "Renk paletini yaratıcı girdilerimizden seçtik: buz mavisi ve turuncu." } });
  await db.supportRequest.create({ data: { teamId: team.id, title: "Işık efekti", description: "Godot'ta 2D ışık maskesini nasıl kullanırız?", instructorId, createdById: participantIds[0] } });
}

/**
 * Arşivlenmiş 2025 kampı: yayınlanmış takım ve galeride görünen, oynanabilir sentetik demo oyunu (prisma/demo-game).
 * Dosyalar STORAGE_DIR/games/<sürüm>/ altına yazılır. Tekrar çalıştırılabilir.
 */
async function seedArchivedGame(eventId: string, organizerId: string, participantIds: string[]) {
  await db.event.update({ where: { id: eventId }, data: { competitionStartsAt: at(-345), competitionEndsAt: at(-343), submissionDeadline: at(-343), juryStartsAt: at(-342), juryEndsAt: at(-341), resultsAt: at(-340), teamsPublishedAt: at(-346) } });
  let team = await db.team.findFirst({ where: { eventId, number: 1 } });
  if (!team) {
    team = await db.team.create({ data: { eventId, number: 1, name: "Kum Saati", bio: "2025 kampının fener sevdalısı takımı.", members: { create: participantIds.map((userId, k) => ({ eventId, userId, category: k === 0 ? "PROGRAMMER" as const : "DESIGNER" as const, changedById: organizerId, joinedAt: at(-346) })) } } });
  }
  if (await db.game.findUnique({ where: { teamId: team.id } })) return;
  const dir = path.join(import.meta.dirname, "demo-game");
  const names = await readdir(dir);
  const files = await Promise.all(names.map(async (name) => ({ name, data: await readFile(path.join(dir, name)) })));
  const game = await db.game.create({ data: {
    eventId, teamId: team.id, title: "Kum Saati Feneri", summary: "Düşen kıvılcımları toplayıp feneri yanık tut.", engine: "HTML5 Canvas", technologies: ["JavaScript", "Canvas 2D"],
    description: "Kum saati ters döndüğünde kasabanın tek ışığı fenerdir. Gökten düşen kıvılcımları yakalayarak feneri yanık tut; beş kıvılcım kaçırırsan fener söner.\n\nBu oyun demo verisidir.",
    controls: "Ok tuşları veya A/D: hareket · Fare/dokunma: feneri sürükle · Boşluk: yeniden başla",
  } });
  const version = await db.gameVersion.create({ data: {
    gameId: game.id, number: 1, notes: "Game Jam teslimi", entryPath: "index.html", fileCount: files.length, totalBytes: files.reduce((n, f) => n + f.data.length, 0),
    archiveBytes: files.reduce((n, f) => n + f.data.length, 0), checksum: createHash("sha256").update(Buffer.concat(files.map((f) => f.data))).digest("hex"), createdById: participantIds[0], createdAt: at(-344),
  } });
  const target = path.join(path.resolve(process.env.STORAGE_DIR ?? "storage"), "games", version.id);
  await mkdir(target, { recursive: true });
  for (const f of files) await writeFile(path.join(target, f.name), f.data);
  await db.game.update({ where: { id: game.id }, data: { finalVersionId: version.id, submittedAt: at(-343), submittedById: participantIds[0], publishStatus: "APPROVED", publishedAt: at(-341), reviewedById: organizerId } });
}

/** Arşivlenmiş kampın jüri sonucu: önerilen ölçütler, onaylı değerlendirme, ödül, halk oyu ve yayınlanmış sonuçlar. Tekrar çalıştırılabilir. */
async function seedArchivedResults(eventId: string, juryId: string, voterIds: string[]) {
  const game = await db.game.findFirst({ where: { eventId }, select: { id: true, finalVersionId: true } });
  if (!game?.finalVersionId || (await db.evaluationCriterion.count({ where: { eventId } }))) return;
  const defaults = [["Eğlence ve oynanış", 25], ["Tema uyumu", 20], ["Özgünlük", 20], ["Görsel ve ses", 20], ["Teknik uygulama", 15]] as const;
  const criteria = [];
  for (const [i, [name, weight]] of defaults.entries()) criteria.push(await db.evaluationCriterion.create({ data: { eventId, name, maxScore: 10, weight, sortOrder: (i + 1) * 10 } }));
  const assignment = await db.juryAssignment.create({ data: { eventId, juryId, gameId: game.id } });
  await db.evaluation.create({ data: { assignmentId: assignment.id, gameVersionId: game.finalVersionId, status: "SUBMITTED", submittedAt: at(-341), comment: "Basit ama bağımlılık yapan bir döngü; tema güzel yorumlanmış.", scores: { create: criteria.map((c, i) => ({ criterionId: c.id, score: [9, 8, 7, 8, 8][i] })) } } });
  await db.award.create({ data: { eventId, name: "Birincilik", description: "Jüri puanı en yüksek oyun", sortOrder: 10, gameId: game.id } });
  for (const userId of voterIds) await db.publicVote.upsert({ where: { eventId_userId: { eventId, userId } }, update: {}, create: { eventId, gameId: game.id, userId } });
  await db.event.update({ where: { id: eventId }, data: { publicVoteStartsAt: at(-343), publicVoteEndsAt: at(-341), resultsPublishedAt: at(-340) } });
}

/** Galeri demo verisi: sentetik piksel desenli fotoğraflar (sharp ile üretilir), bir albüm ve bir onay bekleyen paylaşım. */
async function seedMedia(eventId: string, organizerId: string, participantId: string, palette: string[]) {
  if (await db.mediaItem.count({ where: { eventId } })) return;
  const { default: sharp } = await import("sharp");
  const { randomUUID } = await import("node:crypto");
  const dir = path.join(path.resolve(process.env.STORAGE_DIR ?? "storage"), "images");
  await mkdir(dir, { recursive: true });
  const album = await db.mediaAlbum.create({ data: { eventId, title: "Game Jam anları", visibility: "PUBLIC", sortOrder: 10 } });
  const captions = ["Tema açıklandığı an", "Gece yarısı hata ayıklama", "Ödül töreni", "Takım fotoğrafı (onay bekliyor)"];
  for (const [i, caption] of captions.entries()) {
    const cells = Array.from({ length: 48 }, (_, k) => `<rect x="${(k % 8) * 40}" y="${Math.floor(k / 8) * 40}" width="40" height="40" fill="${palette[(k * (i + 3)) % palette.length]}"/>`).join("");
    const key = randomUUID() + ".webp";
    await writeFile(path.join(dir, key), await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240">${cells}</svg>`)).resize(960).webp({ quality: 80 }).toBuffer());
    const pending = i === 3;
    await db.mediaItem.create({ data: { eventId, albumId: album.id, uploaderId: pending ? participantId : organizerId, storageKey: key, caption, visibility: "PUBLIC", status: pending ? "PENDING" : "APPROVED", moderatedAt: pending ? null : at(-1) } });
  }
}

/** Arşivlenmiş kamp için örnek sertifikalar: katılım ve ödül belgeleri (biri iptal edilmiş). Tekrar çalıştırılabilir. */
async function seedCertificates(eventId: string, organizerId: string) {
  if (await db.certificateTemplate.count({ where: { eventId } })) return;
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId }, select: { name: true, year: true } });
  const members = await db.teamMember.findMany({ where: { eventId, leftAt: null }, select: { user: { select: { id: true, name: true } } } });
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const { randomBytes } = await import("node:crypto");
  const kinds = [
    { kind: "PARTICIPATION" as const, name: "Katılım belgesi", title: "Katılım Belgesi", detail: "", text: (n: string) => `${n}, ${event.name} etkinliğine katılımcı olarak katılmış ve Game Jam sürecini tamamlamıştır.` },
    { kind: "AWARD" as const, name: "Ödül belgesi", title: "Başarı Belgesi", detail: "Birincilik", text: (n: string) => `${n}, ${event.name} Game Jam yarışmasında takımıyla birlikte “Birincilik” ödülünü kazanmıştır.` },
  ];
  const signatories = [{ name: "Etkinlik Koordinatörü", title: "Balıkesir Üniversitesi" }];
  for (const k of kinds) {
    const template = await db.certificateTemplate.create({ data: { eventId, kind: k.kind, name: k.name, title: k.title, body: k.text("{{ad}}"), signatory1Name: signatories[0].name, signatory1Title: signatories[0].title } });
    for (const [i, { user }] of members.entries()) {
      const [{ nextval }] = await db.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('certificate_number_seq')`;
      const number = `BAUN-${event.year}-${String(nextval).padStart(6, "0")}`;
      const body = k.text(user.name);
      const issuedAt = at(-339);
      const revoked = k.kind === "AWARD" && i === 1;
      await db.certificate.create({ data: {
        number, verifyCode: [...randomBytes(20)].map((b) => alphabet[b % 32]).join(""), eventId, templateId: template.id, userId: user.id, recipientName: user.name, title: k.title, body, detail: k.detail, signatories,
        contentHash: createHash("sha256").update(JSON.stringify([number, user.name, k.title, body, k.detail, signatories, issuedAt.toISOString()])).digest("hex"), issuedAt, issuedById: organizerId,
        ...(revoked ? { status: "REVOKED" as const, revokedAt: at(-338), revokedReason: "Demo: hatalı ad yazımı nedeniyle iptal edildi.", revokedById: organizerId } : {}),
      } });
    }
  }
}

/** Sponsor, bütçe, envanter, çalışma alanı, ikram ve organizasyon görevi demo verisi (kurgusal kurumlar). Tekrar çalıştırılabilir. */
async function seedOperations(eventId: string, organizerId: string) {
  if (await db.sponsor.count({ where: { eventId } })) return;
  const main = await db.sponsor.create({ data: { eventId, name: "Kuzey Piksel Stüdyo (demo)", tier: "Ana sponsor", contribution: "BOTH", cashAmount: "20000", inKindDescription: "Ödül olarak 3 çizim tableti", sortOrder: 10 } });
  await db.sponsor.create({ data: { eventId, name: "Ege Kod Atölyesi (demo)", tier: "Destekçi", contribution: "IN_KIND", inKindDescription: "Game Jam gecesi pizza ikramı", sortOrder: 20 } });
  const cats = new Map<string, string>();
  for (const [i, [name, kind, planned]] of ([["Sponsor desteği", "INCOME", "20000"], ["Üniversite katkısı", "INCOME", "10000"], ["Yemek ve ikram", "EXPENSE", "12000"], ["Ödüller", "EXPENSE", "9000"], ["Basılı materyal ve tanıtım", "EXPENSE", "3000"]] as const).entries()) {
    cats.set(name, (await db.budgetCategory.create({ data: { eventId, name, kind, plannedAmount: planned, sortOrder: (i + 1) * 10 } })).id);
  }
  await db.budgetTransaction.createMany({ data: [
    { eventId, categoryId: cats.get("Sponsor desteği")!, sponsorId: main.id, amount: "20000", occurredAt: at(-20, 9), description: "Ana sponsor nakdi desteği", reference: "DEMO-001", createdById: organizerId },
    { eventId, categoryId: cats.get("Üniversite katkısı")!, amount: "10000", occurredAt: at(-18, 9), description: "Bölüm etkinlik bütçesi", createdById: organizerId },
    { eventId, categoryId: cats.get("Yemek ve ikram")!, amount: "4850.75", occurredAt: at(-2, 12), description: "Eğitim haftası öğle yemekleri", reference: "DEMO-F-17", createdById: organizerId },
    { eventId, categoryId: cats.get("Basılı materyal ve tanıtım")!, amount: "1240", occurredAt: at(-15, 9), description: "Afiş ve yaka kartı baskısı", createdById: organizerId },
    { eventId, categoryId: cats.get("Basılı materyal ve tanıtım")!, amount: "1240", occurredAt: at(-15, 9), description: "Afiş baskısı (mükerrer)", status: "VOIDED", voidedAt: at(-14, 9), voidedById: organizerId, voidReason: "Aynı fatura iki kez girildi", createdById: organizerId },
  ] });
  const tablets = await db.equipment.upsert({ where: { serialNumber: "DEMO-TBL" }, update: {}, create: { name: "Çizim tableti", category: "Donanım", serialNumber: "DEMO-TBL", quantity: 6 } });
  await db.equipment.upsert({ where: { serialNumber: "DEMO-VR" }, update: {}, create: { name: "VR gözlüğü", category: "Donanım", serialNumber: "DEMO-VR", quantity: 2 } });
  await db.equipment.upsert({ where: { serialNumber: "DEMO-UZT" }, update: {}, create: { name: "Uzatma kablosu", category: "Elektrik", serialNumber: "DEMO-UZT", quantity: 20 } });
  const teams = await db.team.findMany({ where: { eventId }, orderBy: { number: "asc" }, select: { id: true } });
  for (const [i, t] of teams.entries()) {
    await db.workspaceAllocation.upsert({ where: { teamId: t.id }, update: {}, create: { eventId, teamId: t.id, location: `Mühendislik B blok, Lab ${i + 1}`, updatedById: organizerId } });
  }
  if (teams[0]) await db.equipmentAllocation.create({ data: { equipmentId: tablets.id, eventId, teamId: teams[0].id, quantity: 2, allocatedById: organizerId, dueAt: at(14, 15) } });
  await db.cateringPlan.createMany({ data: [
    { eventId, meal: "LUNCH", servesAt: at(3, 9), menu: "Mercimek çorbası, tavuk sote, pilav, ayran", headcount: 14, vendor: "Kampüs yemekhanesi", estimatedCost: "2100", status: "CONFIRMED", notes: "2 vejetaryen menü" },
    { eventId, meal: "SNACK", servesAt: at(3, 21), menu: "Gece yarısı pizzası ve çay", headcount: 14, vendor: "Ege Kod Atölyesi (demo) sponsorluğu", status: "PLANNED" },
  ] });
  await db.organizationTask.createMany({ data: [
    { eventId, title: "Jüri davetlerini gönder", assigneeId: organizerId, dueAt: at(2, 15), priority: "HIGH", createdById: organizerId },
    { eventId, title: "Laboratuvar anahtarlarını teslim al", dueAt: at(1, 7), createdById: organizerId },
    { eventId, title: "Afiş tasarımını onayla", assigneeId: organizerId, status: "DONE", completedAt: at(-10), createdById: organizerId },
  ] });
}

/**
 * Raporlar için sentetik başvuru geçmişi: kurgusal adlar, .test alan adı, 2099… öğrenci numaraları.
 * Bazı adaylar iki etkinliğe de başvurur (tekrar başvuru ve önceki ret raporu için).
 */
async function seedApplicationHistory(runningId: string, archivedId: string, participants: { id: string; email: string; name: string }[]) {
  if (await db.application.count({ where: { eventId: runningId } })) return;
  const faculties = await db.faculty.findMany({ where: { name: { in: ["Mühendislik Fakültesi", "Güzel Sanatlar Fakültesi", "Fen-Edebiyat Fakültesi", "Necatibey Eğitim Fakültesi"] } }, orderBy: { name: "asc" } });
  type Row = { no: number; name: string; email?: string; category: "PROGRAMMER" | "DESIGNER"; grade: number; status: "ACCEPTED" | "WAITLISTED" | "REJECTED"; admission?: "CONFIRMED" | "DECLINED" | "EXPIRED"; userId?: string };
  const names = ["Arda", "Selin", "Mert", "Defne", "Emir", "Ece", "Yusuf", "Nehir", "Ali", "Duru", "Kerem", "İpek", "Ozan", "Lara"];
  const running: Row[] = [
    ...participants.map((p, i) => ({ no: 1 + i, name: p.name, email: p.email, category: (i % 2 === 0 ? "PROGRAMMER" : "DESIGNER") as Row["category"], grade: 2 + (i % 3), status: "ACCEPTED" as const, admission: "CONFIRMED" as const, userId: p.id })),
    ...names.map((n, i) => ({ no: 11 + i, name: `${n} Aday`, category: (i % 3 === 0 ? "DESIGNER" : "PROGRAMMER") as Row["category"], grade: 1 + (i % 4), status: (i < 2 ? "ACCEPTED" : i < 5 ? "WAITLISTED" : "REJECTED") as Row["status"], admission: i === 0 ? ("DECLINED" as const) : i === 1 ? ("EXPIRED" as const) : undefined })),
  ];
  // Arşiv etkinliği: 3. ve 4. katılımcı o yıl kabul edilmiş; 6 aday o yıl da reddedilmiş (tekrar başvuru).
  const archived: Row[] = [
    ...running.slice(2, 4).map((r) => ({ ...r, admission: "CONFIRMED" as const })),
    ...running.slice(9, 15).map((r) => ({ ...r, status: "REJECTED" as const, admission: undefined, grade: Math.max(1, r.grade - 1) })),
    ...["Bora", "Ilgın", "Tuna", "Masal"].map((n, i) => ({ no: 41 + i, name: `${n} Aday`, category: (i % 2 ? "DESIGNER" : "PROGRAMMER") as Row["category"], grade: 3, status: "ACCEPTED" as const, admission: "CONFIRMED" as const })),
  ];
  for (const [eventId, rows, base] of [[runningId, running, at(-50, 9)], [archivedId, archived, at(-390, 9)]] as const) {
    for (const [i, r] of rows.entries()) {
      const createdAt = new Date(base.getTime() + i * 3 * 60 * 60 * 1000);
      const app = await db.application.create({ data: {
        eventId, email: r.email ?? `demo.aday${r.no}@kamp.test`, emailVerifiedAt: createdAt, fullName: r.name, studentNumber: String(20990000 + r.no), phone: "0555000" + String(1000 + r.no),
        facultyId: faculties[r.no % faculties.length].id, departmentName: r.category === "DESIGNER" ? "Grafik Tasarımı" : "Bilgisayar Mühendisliği", grade: r.grade, gpa: (2.2 + ((r.no * 37) % 17) / 10).toFixed(2),
        category: r.category, studentStatus: "VERIFIED", status: r.status, resultPublishedAt: new Date(base.getTime() + 25 * DAY), createdAt,
      } });
      if (r.admission) {
        await db.admission.create({ data: { applicationId: app.id, eventId, status: r.admission, invitedAt: new Date(base.getTime() + 25 * DAY), responseDeadline: new Date(base.getTime() + 27 * DAY), respondedAt: r.admission === "EXPIRED" ? null : new Date(base.getTime() + 26 * DAY), userId: r.admission === "CONFIRMED" ? r.userId : undefined } });
      }
    }
  }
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

  const assistant = await upsertUser("yardimci.can@kamp.test", "Can Yardımcı Eğitmen", password);
  await member(running.id, assistant.id, "ASSISTANT_INSTRUCTOR");
  const participants = [];
  for (const [i, name] of ["Elif Katılımcı", "Burak Katılımcı", "Zehra Katılımcı", "Kaan Katılımcı"].entries()) {
    const user = await upsertUser(`katilimci${i + 1}@kamp.test`, name, password);
    await member(running.id, user.id, "PARTICIPANT");
    await db.eventMembership.update({ where: { eventId_userId_role: { eventId: running.id, userId: user.id, role: "PARTICIPANT" } }, data: { category: i % 2 === 0 ? "PROGRAMMER" : "DESIGNER" } });
    participants.push(user);
  }
  await seedTrainingCamp(running.id, organizerA.id, instructor.id, assistant.id, participants.map((p) => p.id));
  await seedTeams(running.id, organizerA.id, participants.map((p) => p.id));
  await seedCompetition(running.id, participants.map((p) => p.id), instructor.id);
  for (const p of participants.slice(2)) await member(archived.id, p.id, "PARTICIPANT");
  await seedArchivedGame(archived.id, organizerB.id, participants.slice(2).map((p) => p.id));
  await member(archived.id, jury.id, "JURY");
  await seedMedia(running.id, organizerA.id, participants[0].id, ["#8FD3FF", "#3A4FC4", "#FFB347", "#0E1233", "#F2F4FF"]);
  if (!(await db.announcement.count({ where: { eventId: running.id } }))) {
    await db.announcement.create({ data: { eventId: running.id, title: "Game Jam salonu belli oldu", body: "Game Jam, Mühendislik Fakültesi B blok bilgisayar laboratuvarlarında yapılacak. Kendi bilgisayarını getirmek isteyenler için priz ve masa ayrıldı.", audience: "PUBLIC", status: "PUBLISHED", publishedAt: at(-1), pinned: true, createdById: organizerA.id } });
    await db.announcement.create({ data: { eventId: running.id, title: "Tema açıklama yayını", body: "Tema, yarışma başlangıcında canlı yayında açıklanacak.", audience: "PARTICIPANTS", status: "SCHEDULED", publishAt: at(1), createdById: organizerA.id } });
  }
  await seedArchivedResults(archived.id, jury.id, participants.slice(0, 2).map((p) => p.id));
  await seedCertificates(archived.id, organizerB.id);
  await seedOperations(running.id, organizerA.id);
  await seedApplicationHistory(running.id, archived.id, participants);

  console.info("Seed tamamlandı: 10 sentetik kullanıcı, 3 etkinlik (başvuruda, eğitimde, arşivlenmiş), eğitim programı, yoklama, takımlar, başvuru geçmişi (36 sentetik başvuru), sponsor/bütçe ve yayınlanmış demo oyunu.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
