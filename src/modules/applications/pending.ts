import "server-only";
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db, type DbTx } from "@/lib/db";
import { env } from "@/lib/env";
import { ConflictError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { stageTranscript, discardStagedTranscript, deleteExpiredTranscript, expiredTranscriptCandidates, readPrivateFile } from "@/lib/storage";
import { applicationEmailSchema, applicationSchema } from "./schemas";
import { hashCredential, isApplicationOpen, publicApplicationEvent } from "./access";
import { validateApplicationInput, persistVerifiedApplication } from "./service";
import { enqueueEmail } from "@/modules/notifications/service";
import { writeAudit } from "@/modules/audit/service";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
export const pendingCookieName = (eventId: string) => "gj_pending_" + eventId;
const codeDigest = (id: string, code: string) => createHmac("sha256", env().BETTER_AUTH_SECRET).update("application-code:" + id + ":" + code).digest("hex");
const credentialSchema = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
async function lockEvent(tx: DbTx, eventId: string) { await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`; }
function checkEmail(domains: string[], email: string) {
  if (!domains.includes(email.split("@")[1])) throw new ValidationError("İzin verilen üniversite e-posta adresini kullan.", { email: ["Üniversite e-posta alan adını kontrol et."] });
}
async function queueCode(tx: DbTx, pending: { id: string; email: string; sendCount: number }, eventName: string, code: string) {
  await enqueueEmail(tx, { dedupeKey: "pending-code:" + pending.id + ":" + pending.sendCount, to: pending.email, subject: eventName + " · Başvuru doğrulama kodun", text: "Başvuru doğrulama kodun: " + code + "\nKod 10 dakika geçerlidir ve tek kullanımlıktır. Başvurun, kod doğrulanmadan değerlendirmeye alınmaz. Bu isteği sen yapmadıysan kodu paylaşma." });
}
export async function getPendingApplication(eventId: string, credential?: string) {
  if (!credentialSchema.safeParse(credential).success) return null;
  return db.pendingApplication.findFirst({ where: { eventId, sessionHash: hashCredential(credential!), expiresAt: { gt: new Date() } }, select: { email: true, lastSentAt: true, codeExpiresAt: true, expiresAt: true, attempts: true } });
}

export async function beginApplication(slug: string, raw: unknown, file: File | undefined, credential?: string) {
  const email = applicationEmailSchema.parse((raw as Record<string, unknown>)?.email);
  const input = applicationSchema.parse(raw);
  const event = await publicApplicationEvent(slug);
  if (!isApplicationOpen(event)) throw new ConflictError("Başvuru dönemi kapalı.");
  checkEmail(event.applicationSettings?.allowedEmailDomains ?? [], email);
  // Validate academic and dynamic fields before storing the private upload.
  await validateApplicationInput(db, event, input, email);
  if (!file?.size) throw new ValidationError("Transkript zorunludur.", { transcript: ["En fazla 10 MB PDF transkript yükle."] });
  const staged = await stageTranscript(file);
  const token = credentialSchema.safeParse(credential).success ? credential! : randomBytes(32).toString("base64url");
  const now = new Date();
  try {
    return await db.$transaction(async tx => {
      await lockEvent(tx, event.id);
      const current = await publicApplicationEvent(slug, tx);
      if (!isApplicationOpen(current)) throw new ConflictError("Başvuru dönemi kapalı.");
      checkEmail(current.applicationSettings?.allowedEmailDomains ?? [], email);
      await validateApplicationInput(tx, current, input, email);
      if (await tx.application.findFirst({ where: { eventId: event.id, OR: [{ email }, { studentNumber: input.studentNumber }] }, select: { id: true } })) throw new ConflictError("Bu bilgilerle kesinleşmiş başvuru mevcut. Güvenli takip bağlantısı isteyerek başvurunu güncelleyebilirsin.");
      const previous = await tx.pendingApplication.findUnique({ where: { eventId_email: { eventId: event.id, email } } });
      if (previous) {
        if (previous.sessionHash !== hashCredential(token) || previous.expiresAt <= now) throw new ConflictError("Bu e-posta için bekleyen bir doğrulama var. Başvuruyu başlattığın tarayıcıda doğrulamaya devam et; geçici kayıt 24 saat sonra kaldırılır.");
        // Retried submit never overwrites the original payload or queues another code.
        await discardStagedTranscript(staged.storageKey);
        return { token, expires: previous.expiresAt, eventId: event.id, pending: true as const };
      }
      const id = randomUUID(); const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      const payload = { ...input, gpa: String(input.gpa), hasGameExperience: input.hasGameExperience === null ? "" : input.hasGameExperience ? "yes" : "no" };
      const pending = await tx.pendingApplication.create({ data: { id, eventId: event.id, email, payload, ...staged, sessionHash: hashCredential(token), codeHash: codeDigest(id, code), codeExpiresAt: new Date(now.getTime() + 10 * MINUTE), expiresAt: new Date(now.getTime() + DAY) } });
      await queueCode(tx, pending, event.name, code);
      await writeAudit(tx, { actorId: null, eventId: event.id, action: "application.pending_created", entityType: "PendingApplication", entityId: id });
      return { token, expires: pending.expiresAt, eventId: event.id, pending: true as const };
    });
  } catch (error) {
    await discardStagedTranscript(staged.storageKey);
    if (isUniqueViolation(error)) throw new ConflictError("Bu başvuru için doğrulama zaten başlatılmış.");
    throw error;
  }
}

export async function resendApplicationCode(slug: string, credential?: string) {
  const token = credentialSchema.parse(credential); const event = await publicApplicationEvent(slug);
  await db.$transaction(async tx => {
    await lockEvent(tx, event.id);
    const current = await publicApplicationEvent(slug, tx);
    if (!isApplicationOpen(current)) throw new ConflictError("Başvuru dönemi kapalı.");
    const pending = await tx.pendingApplication.findFirst({ where: { eventId: event.id, sessionHash: hashCredential(token), expiresAt: { gt: new Date() } } });
    if (!pending) throw new ValidationError("Doğrulama oturumu sona erdi. Başvurunu yeniden başlat.");
    const elapsed = Date.now() - pending.lastSentAt.getTime();
    if (elapsed < MINUTE) throw new ConflictError("Yeni kod istemek için 60 saniye bekle.");
    // Attempts never reset within a pending submission; a resend cannot bypass the guess limit.
    if (pending.attempts >= 5) throw new ConflictError("Doğrulama deneme sınırına ulaşıldı. Geçici kayıt sona erdiğinde yeniden başvurabilirsin.");
    if (elapsed < 60 * MINUTE && pending.sendCount >= 5) throw new ConflictError("Kod gönderme sınırına ulaşıldı. Bir saat sonra tekrar dene.");
    checkEmail(current.applicationSettings?.allowedEmailDomains ?? [], pending.email);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const updated = await tx.pendingApplication.update({ where: { id: pending.id }, data: { codeHash: codeDigest(pending.id, code), codeExpiresAt: new Date(Date.now() + 10 * MINUTE), lastSentAt: new Date(), sendCount: { increment: 1 } } });
    await queueCode(tx, updated, event.name, code);
  });
}

export async function confirmApplicationCode(slug: string, credential: string | undefined, rawCode: unknown) {
  const token = credentialSchema.parse(credential); const code = z.string().trim().regex(/^\d{6}$/, "6 haneli doğrulama kodunu gir.").parse(rawCode);
  const event = await publicApplicationEvent(slug);
  const sessionToken = randomBytes(32).toString("base64url"); const trackingToken = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAY);
  try {
    const result = await db.$transaction(async tx => {
      await lockEvent(tx, event.id);
      const current = await publicApplicationEvent(slug, tx);
      if (!isApplicationOpen(current)) throw new ConflictError("Başvuru dönemi kapalı; doğrulama tamamlanamaz.");
      const pending = await tx.pendingApplication.findFirst({ where: { eventId: event.id, sessionHash: hashCredential(token), expiresAt: { gt: new Date() } } });
      if (!pending) throw new ValidationError("Doğrulama oturumu sona erdi veya kod zaten kullanıldı.");
      if (pending.attempts >= 5) return { error: "Doğrulama deneme sınırına ulaşıldı." };
      if (pending.codeExpiresAt <= new Date()) return { error: "Kodun süresi dolmuş. Yeni kod iste." };
      if (!timingSafeEqual(Buffer.from(pending.codeHash, "hex"), Buffer.from(codeDigest(pending.id, code), "hex"))) {
        await tx.pendingApplication.update({ where: { id: pending.id }, data: { attempts: { increment: 1 } } });
        return { error: "Doğrulama kodu yanlış. Kalan deneme: " + (4 - pending.attempts) };
      }
      checkEmail(current.applicationSettings?.allowedEmailDomains ?? [], pending.email);
      const input = applicationSchema.parse(pending.payload);
      const bytes = await readPrivateFile(pending.storageKey);
      if (createHash("sha256").update(bytes).digest("hex") !== pending.checksum) throw new ConflictError("Transkript dosyası doğrulanamadı. Başvuru tamamlanmadı.");
      const accessData = { emailVerifiedAt: new Date(), sessionHash: hashCredential(sessionToken), sessionExpiresAt: expires, tokenHash: hashCredential(trackingToken), tokenExpiresAt: expires };
      const access = await tx.applicationAccess.upsert({ where: { eventId_email: { eventId: event.id, email: pending.email } }, create: { eventId: event.id, email: pending.email, ...accessData }, update: accessData });
      const application = await persistVerifiedApplication(tx, current, access, input, { storageKey: pending.storageKey, originalName: pending.originalName, mimeType: pending.mimeType, size: pending.size, checksum: pending.checksum }, false);
      await tx.pendingApplication.delete({ where: { id: pending.id } });
      await tx.emailOutbox.deleteMany({ where: { dedupeKey: { startsWith: "pending-code:" + pending.id + ":" }, status: { not: "PROCESSING" } } });
      await enqueueEmail(tx, { dedupeKey: "application-confirmed:" + application.id, to: pending.email, subject: event.name + " · Başvurun tamamlandı", text: "Başvuru numaran: " + application.id + "\nE-postan doğrulandı, başvurun değerlendirmeye hazır. Öğrencilik durumun ayrıca kontrol edilecek.\nGüvenli takip bağlantın (24 saat, tek kullanımlık):\n" + env().APP_URL + "/events/" + slug + "/apply/verify?token=" + trackingToken + "\nBağlantı sona ererse başvuru sayfasından yeni takip bağlantısı isteyebilirsin." });
      return { id: application.id };
    });
    if ("error" in result) throw new ValidationError(result.error!);
    return { ...result, eventId: event.id, sessionToken, expires };
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Aynı etkinlikte bu öğrenci numarası veya e-posta ile ikinci kesin başvuru yapılamaz.");
    throw error;
  }
}

/** Only expired, unverified submissions are deleted; confirmed records and their files are untouched. */
export async function cleanupPendingApplications(now = new Date()) {
  const candidates = await db.pendingApplication.findMany({ where: { expiresAt: { lte: now } }, take: 100, select: { id: true, eventId: true } });
  let removed = 0;
  for (const candidate of candidates) await db.$transaction(async tx => {
    await lockEvent(tx, candidate.eventId);
    const pending = await tx.pendingApplication.findFirst({ where: { id: candidate.id, expiresAt: { lte: now } } });
    if (!pending) return;
    if (await tx.storedFile.findUnique({ where: { storageKey: pending.storageKey } })) throw new Error("Confirmed file cannot be removed");
    await deleteExpiredTranscript(pending.storageKey);
    await tx.emailOutbox.deleteMany({ where: { dedupeKey: { startsWith: "pending-code:" + pending.id + ":" }, status: { not: "PROCESSING" } } });
    await tx.pendingApplication.delete({ where: { id: pending.id } }); removed++;
  });
  await db.emailOutbox.deleteMany({ where: { dedupeKey: { startsWith: "pending-code:" }, createdAt: { lt: new Date(now.getTime() - DAY) }, status: { not: "PROCESSING" } } });
  // Recover uploads orphaned by a process crash before the pending transaction committed.
  for (const key of await expiredTranscriptCandidates(new Date(now.getTime() - DAY))) {
    const stored = await db.storedFile.findUnique({ where: { storageKey: key }, select: { id: true } });
    const pending = await db.pendingApplication.findUnique({ where: { storageKey: key }, select: { id: true } });
    if (!stored && !pending) await deleteExpiredTranscript(key);
  }
  return removed;
}
