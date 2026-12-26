import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db, type DbTx } from "@/lib/db";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { applicationEmailSchema } from "./schemas";
import { enqueueEmail } from "@/modules/notifications/service";
import { writeAudit } from "@/modules/audit/service";

const TOKEN = /^[a-zA-Z0-9_-]{43}$/;
const SESSION_MS = 24 * 60 * 60_000;
const LINK_MS = 30 * 24 * 60 * 60_000;
const newToken = () => randomBytes(32).toString("base64url");
export const applicationUrl = (slug: string) => env().APP_URL + "/events/" + slug + "/apply";
export const hashCredential = (value: string) => createHash("sha256").update(value).digest("hex");
export const accessCookieName = (eventId: string) => "gj_application_" + eventId;
export function isApplicationOpen(event: { publishStatus: string; phase: string; applicationOpensAt: Date | null; applicationClosesAt: Date | null; applicationSettings: { isEnabled: boolean } | null }, now = new Date()) {
  return event.publishStatus === "PUBLISHED" && event.phase === "APPLICATION" && !!event.applicationSettings?.isEnabled && !!event.applicationOpensAt && !!event.applicationClosesAt && event.applicationOpensAt <= now && now < event.applicationClosesAt;
}
export async function publicApplicationEvent(slug: string, tx: DbTx = db) {
  const event = await tx.event.findUnique({ where: { slug }, include: { applicationSettings: true, applicationFields: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { key: "asc" }] }, theme: true } });
  if (!event || event.publishStatus === "DRAFT") throw new NotFoundError("Etkinlik bulunamadı.");
  return event;
}
export async function loadApplicationAccess(eventId: string, token: string | undefined, tx: DbTx = db) {
  if (!token || !TOKEN.test(token)) return null;
  return tx.applicationAccess.findFirst({ where: { eventId, sessionHash: hashCredential(token), sessionExpiresAt: { gt: new Date() } } });
}
export async function requireApplicationAccess(eventId: string, token: string | undefined, tx: DbTx = db) {
  const access = await loadApplicationAccess(eventId, token, tx);
  if (!access) throw new ValidationError("Başvuruna erişmek için e-postandaki takip bağlantısını kullan.");
  return access;
}
export async function revokeApplicationAccess(eventId: string, token?: string) {
  if (!token) return;
  await db.applicationAccess.updateMany({ where: { eventId, sessionHash: hashCredential(token) }, data: { sessionHash: null, sessionExpiresAt: null } });
}

/** Başvuru adresinin etkinlikte izin verilen üniversite alanında olduğunu kontrol eder. */
export function assertAllowedEmail(event: { applicationSettings: { allowedEmailDomains: string[] } | null }, email: string) {
  if (!event.applicationSettings?.allowedEmailDomains.includes(email.split("@")[1])) throw new ValidationError("Bu etkinlik için izin verilen üniversite e-posta adresini kullan.", { email: ["Üniversite e-posta adresini yaz."] });
}

/** Veritabanı tabanlı hız sınırı. Çağıranın transaction'ı geri alınsa da sayaç kalır. */
export async function consumeRateLimit(scope: string, id: string, { max, minGapMs = 0 }: { max: number; minGapMs?: number }) {
  const key = scope + ":" + hashCredential(id);
  const now = Date.now();
  await db.$transaction(async tx => {
    await tx.rateLimit.createMany({ data: { key, count: 0, lastRequest: BigInt(0) }, skipDuplicates: true });
    await tx.$queryRaw`SELECT id FROM rate_limits WHERE key = ${key} FOR UPDATE`;
    const rate = await tx.rateLimit.findUniqueOrThrow({ where: { key } });
    const elapsed = now - Number(rate.lastRequest);
    if (elapsed < minGapMs || (elapsed < 3_600_000 && rate.count >= max)) throw new ConflictError("Kısa sürede çok fazla istek geldi. Biraz sonra tekrar dene.");
    await tx.rateLimit.update({ where: { key }, data: { count: elapsed >= 3_600_000 ? 1 : rate.count + 1, lastRequest: BigInt(now) } });
  });
}

/** Tarayıcı oturumu açar. Aynı başvurunun önceki oturumu kapanır (adres başına tek oturum). */
export async function startApplicationSession(tx: DbTx, eventId: string, email: string) {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_MS);
  const data = { sessionHash: hashCredential(token), sessionExpiresAt: expires };
  await tx.applicationAccess.upsert({ where: { eventId_email: { eventId, email } }, create: { eventId, email, ...data }, update: data });
  return { token, expires };
}

/**
 * Başvuru e-postalarına konan kişisel takip bağlantısı. Yalnızca özeti saklanır; süresi dolana ya da yeni bir
 * e-posta yeni bağlantı üretene kadar geçerlidir. Bağlantı yalnızca e-postaya yazılır, uygulama içi bildirime konmaz.
 */
export async function createTrackingLink(tx: DbTx, event: { id: string; slug: string }, email: string) {
  const token = newToken();
  const data = { tokenHash: hashCredential(token), tokenExpiresAt: new Date(Date.now() + LINK_MS) };
  await tx.applicationAccess.upsert({ where: { eventId_email: { eventId: event.id, email } }, create: { eventId: event.id, email, ...data }, update: data });
  return applicationUrl(event.slug) + "/track?token=" + token;
}

/** Daha önce başvurmuş kişi e-postasını kaybettiyse yeni takip bağlantısı ister. Başvurunun var olup olmadığı yanıttan anlaşılmaz. */
export async function requestTrackingLink(slug: string, rawEmail: unknown) {
  const email = applicationEmailSchema.parse(rawEmail);
  const event = await publicApplicationEvent(slug);
  assertAllowedEmail(event, email);
  await consumeRateLimit("application-link", event.id + ":" + email, { max: 5, minGapMs: 60_000 });
  const application = await db.application.findUnique({ where: { eventId_email: { eventId: event.id, email } }, select: { id: true } });
  if (!application) return;
  await db.$transaction(async tx => {
    const link = await createTrackingLink(tx, event, email);
    await enqueueEmail(tx, { dedupeKey: "application-access:" + hashCredential(link), to: email, subject: event.name + " · Başvuru takip bağlantın", inApp: false, text: "Başvurunu görmek ve sonucunu takip etmek için bağlantıyı aç. Bağlantı 30 gün geçerlidir ve sana özeldir, kimseyle paylaşma.\n\n" + link + "\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin." });
  });
}

/** E-postadaki takip bağlantısını tarayıcı oturumuna çevirir. İlk açılış, e-postanın başvuru sahibine ait olduğunu kanıtlar. */
export async function openTrackingLink(slug: string, rawToken: string) {
  const invalid = "Takip bağlantısı geçersiz ya da süresi dolmuş. Sana gelen en son e-postadaki bağlantıyı kullan veya yenisini iste.";
  if (!TOKEN.test(rawToken)) throw new ValidationError(invalid);
  const event = await publicApplicationEvent(slug);
  const session = await db.$transaction(async tx => {
    const access = await tx.applicationAccess.findFirst({ where: { eventId: event.id, tokenHash: hashCredential(rawToken), tokenExpiresAt: { gt: new Date() } } });
    if (!access) throw new ValidationError(invalid);
    const now = new Date();
    const verified = await tx.application.updateMany({ where: { eventId: event.id, email: access.email, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
    if (!access.emailVerifiedAt) await tx.applicationAccess.update({ where: { id: access.id }, data: { emailVerifiedAt: now } });
    if (verified.count) await writeAudit(tx, { actorId: null, eventId: event.id, action: "application.email_verified", entityType: "ApplicationAccess", entityId: access.id });
    return startApplicationSession(tx, event.id, access.email);
  });
  return { event, session };
}
