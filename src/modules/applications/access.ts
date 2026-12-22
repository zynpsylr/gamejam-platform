import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db, type DbTx } from "@/lib/db";
import { env } from "@/lib/env";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { applicationEmailSchema } from "./schemas";
import { enqueueEmail } from "@/modules/notifications/service";
import { writeAudit } from "@/modules/audit/service";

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
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null;
  return tx.applicationAccess.findFirst({ where: { eventId, sessionHash: hashCredential(token), sessionExpiresAt: { gt: new Date() }, emailVerifiedAt: { not: null } } });
}
export async function requireApplicationAccess(eventId: string, token: string | undefined, tx: DbTx = db) {
  const access = await loadApplicationAccess(eventId, token, tx);
  if (!access) throw new ValidationError("E-postanızı doğrulayarak başvurunuza erişin.");
  return access;
}
export async function revokeApplicationAccess(eventId: string, token?: string) {
  if (!token) return;
  await db.applicationAccess.updateMany({ where: { eventId, sessionHash: hashCredential(token) }, data: { sessionHash: null, sessionExpiresAt: null } });
}
export async function requestApplicationAccess(slug: string, rawEmail: unknown) {
  const email = applicationEmailSchema.parse(rawEmail);
  const event = await publicApplicationEvent(slug);
  const domains = event.applicationSettings?.allowedEmailDomains ?? [];
  if (!domains.includes(email.split("@")[1])) throw new ValidationError("Bu etkinlik için izin verilen üniversite e-posta adresinizi kullanın.");
  const existing = await db.application.findUnique({ where: { eventId_email: { eventId: event.id, email } }, select: { id: true } });
  if (!isApplicationOpen(event) && !existing) return { queued: true }; // Uniform tracking response; do not enumerate applications.
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.$transaction(async tx => {
    // Namespace the existing DB-backed rate limit table; lock once per event/email.
    const key = "application-email:" + hashCredential(event.id + ":" + email);
    await tx.rateLimit.upsert({ where: { key }, create: { key, count: 0, lastRequest: BigInt(0) }, update: {} });
    await tx.$queryRaw`SELECT id FROM rate_limits WHERE key = ${key} FOR UPDATE`;
    const rate = await tx.rateLimit.findUniqueOrThrow({ where: { key } });
    const elapsed = now.getTime() - Number(rate.lastRequest);
    if (elapsed < 60_000 || (elapsed < 3_600_000 && rate.count >= 5)) throw new ConflictError("Bağlantı isteğini biraz sonra tekrar deneyin.");
    await tx.rateLimit.update({ where: { key }, data: { count: elapsed >= 3_600_000 ? 1 : rate.count + 1, lastRequest: BigInt(now.getTime()) } });
    await tx.applicationAccess.upsert({ where: { eventId_email: { eventId: event.id, email } }, create: { eventId: event.id, email, tokenHash: hashCredential(token), tokenExpiresAt: new Date(now.getTime() + 30 * 60_000) }, update: { tokenHash: hashCredential(token), tokenExpiresAt: new Date(now.getTime() + 30 * 60_000) } });
    const link = env().APP_URL + "/events/" + event.slug + "/apply/verify?token=" + token;
    await enqueueEmail(tx, { dedupeKey: "application-access:" + hashCredential(token), to: email, subject: event.name + " · E-postanı doğrula", inApp: false, text: "Başvuru ve takip sayfana erişmek için bağlantıyı açıp e-postanı doğrula. Bağlantı 30 dakika geçerlidir ve tek kullanımlıktır.\n\n" + link + "\n\nBu isteği sen yapmadıysan bağlantıyı kullanma." });
  });
  return { queued: true };
}
export async function verifyApplicationAccess(slug: string, rawToken: string) {
  if (!/^[a-zA-Z0-9_-]{43}$/.test(rawToken)) throw new ValidationError("Doğrulama bağlantısı geçersiz veya süresi dolmuş.");
  const event = await publicApplicationEvent(slug);
  const sessionToken = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + 24 * 60 * 60_000);
  await db.$transaction(async tx => {
    const access = await tx.applicationAccess.findFirst({ where: { eventId: event.id, tokenHash: hashCredential(rawToken), tokenExpiresAt: { gt: new Date() } } });
    if (!access) throw new ValidationError("Doğrulama bağlantısı geçersiz veya süresi dolmuş.");
    const changed = await tx.applicationAccess.updateMany({ where: { id: access.id, tokenHash: hashCredential(rawToken), tokenExpiresAt: { gt: new Date() } }, data: { tokenHash: null, tokenExpiresAt: null, sessionHash: hashCredential(sessionToken), sessionExpiresAt: expires, emailVerifiedAt: new Date() } });
    if (!changed.count) throw new ConflictError("Bu doğrulama bağlantısı zaten kullanıldı.");
    await writeAudit(tx, { actorId: null, eventId: event.id, action: "application.email_verified", entityType: "ApplicationAccess", entityId: access.id });
  });
  return { event, sessionToken, expires };
}
