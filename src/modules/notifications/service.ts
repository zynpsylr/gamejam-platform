import "server-only";
import { db, type DbTx } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { EMAIL_TEMPLATES, renderTemplate, type EmailTemplateKey } from "@/config/email-templates";

type EmailInput = { dedupeKey: string; to: string; subject: string; text: string; inApp?: boolean; inAppText?: string };

/**
 * E-postayı dayanıklı kuyruğa ekler (dedupeKey ile tekil). Alıcı kayıtlı ve etkin bir kullanıcıysa aynı içerik uygulama içi bildirim olarak da yazılır.
 * Kişisel bağlantı/kod içeren e-postalarda `inApp: false` ya da bağlantısız bir `inAppText` verilmelidir.
 */
export async function enqueueEmail(tx: DbTx, input: EmailInput) {
  const { inApp = true, inAppText, ...email } = input;
  const job = await tx.emailOutbox.upsert({ where: { dedupeKey: email.dedupeKey }, update: {}, create: email });
  if (inApp) {
    const user = await tx.user.findUnique({ where: { email: email.to.toLowerCase() }, select: { id: true, isActive: true } });
    if (user?.isActive) await createNotification(tx, { userId: user.id, dedupeKey: email.dedupeKey, title: email.subject, ...splitLink(inAppText ?? email.text) });
  }
  return job;
}

export async function createNotification(tx: DbTx, input: { userId: string; dedupeKey: string; title: string; body: string; link?: string | null }) {
  await tx.notification.upsert({ where: { dedupeKey: "n:" + input.dedupeKey }, update: {}, create: { ...input, dedupeKey: "n:" + input.dedupeKey, title: input.title.slice(0, 200), body: input.body.slice(0, 2000) } });
}

/** Metindeki ilk uygulama bağlantısını göreli yola çevirir ve gövdeden ayırır. Başka origin'e bağlantı verilmez. */
export function splitLink(text: string) {
  const origin = new URL(env().APP_URL).origin;
  const match = text.match(new RegExp(origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(/[^\\s]*)?"));
  const link = match ? match[1] || "/" : null;
  const body = match ? text.replace(match[0], "").replace(/(Ayrıntılar|Başvuru ve takip):\s*$/m, "").replace(/\n{3,}/g, "\n\n").trim() : text.trim();
  return { body, link };
}

/** Şablonlu e-posta: veritabanında özelleştirme varsa o, yoksa koddaki varsayılan kullanılır. */
export async function enqueueTemplatedEmail(tx: DbTx, key: EmailTemplateKey, input: { dedupeKey: string; to: string; vars: Record<string, string> }) {
  const override = await tx.emailTemplate.findUnique({ where: { key } });
  const template = override ?? EMAIL_TEMPLATES[key];
  return enqueueEmail(tx, { dedupeKey: input.dedupeKey, to: input.to, subject: renderTemplate(template.subject, input.vars).slice(0, 250), text: renderTemplate(template.body, input.vars) });
}

/** Kuyruk boşalana ya da süre dolana kadar gönderir. Sürekli işçi olmayan ortamlarda istek sonrasında ve zamanlanmış çağrıda kullanılır. */
export async function drainEmailQueue(maxMs = 60_000) {
  const deadline = Date.now() + maxMs;
  let sent = 0;
  for (;;) {
    const count = await processEmailBatch(5);
    sent += count;
    if (!count || Date.now() > deadline) return sent;
  }
}

export async function processEmailBatch(limit = 10) {
  const now = new Date();
  // Stale leases recover after worker crashes. SKIP LOCKED prevents two workers claiming the same row.
  const claimed = await db.$queryRaw<{ id: string }[]>`
    UPDATE email_outbox SET status = 'PROCESSING', "lockedAt" = ${now}, attempts = attempts + 1
    WHERE id IN (
      SELECT id FROM email_outbox
      WHERE (status = 'PENDING' AND "availableAt" <= ${now})
         OR (status = 'PROCESSING' AND "lockedAt" < ${new Date(now.getTime() - 300_000)})
      ORDER BY "availableAt" LIMIT ${limit} FOR UPDATE SKIP LOCKED
    ) RETURNING id
  `;
  for (const { id } of claimed) {
    const job = await db.emailOutbox.findUniqueOrThrow({ where: { id } });
    try {
      const result = await sendMail({ to: job.to, subject: job.subject, text: job.text });
      await db.emailOutbox.update({ where: { id }, data: { status: result.delivered ? "SENT" : "DEVELOPMENT_LOGGED", sentAt: result.delivered ? new Date() : null, lockedAt: null, lastError: result.delivered ? null : result.reason === "SYNTHETIC_RECIPIENT" ? "Örnek adres; e-posta gönderilmedi." : "SMTP yapılandırılmadı; yalnızca geliştirme günlüğüne yazıldı." } });
    } catch {
      await db.emailOutbox.update({ where: { id }, data: { status: job.attempts >= 5 ? "FAILED" : "PENDING", lockedAt: null, lastError: "E-posta gönderimi başarısız.", availableAt: new Date(Date.now() + Math.min(3600, 30 * 2 ** job.attempts) * 1000) } });
    }
  }
  return claimed.length;
}
