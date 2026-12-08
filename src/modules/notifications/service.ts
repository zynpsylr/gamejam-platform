import "server-only";
import { db, type DbTx } from "@/lib/db";
import { sendMail } from "@/lib/mail";

export async function enqueueEmail(tx: DbTx, input: { dedupeKey: string; to: string; subject: string; text: string }) {
  return tx.emailOutbox.upsert({ where: { dedupeKey: input.dedupeKey }, update: {}, create: input });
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
      if (job.dedupeKey.startsWith("pending-code:")) {
        const [, pendingId, generation] = job.dedupeKey.split(":");
        const pending = await db.pendingApplication.findFirst({ where: { id: pendingId, sendCount: Number(generation), codeExpiresAt: { gt: new Date() }, expiresAt: { gt: new Date() } }, select: { id: true } });
        if (!pending) {
          await db.emailOutbox.update({ where: { id }, data: { status: "FAILED", lockedAt: null, text: "[Süresi dolan veya yenilenen doğrulama kodu kaldırıldı.]", lastError: "Doğrulama kodu artık geçerli değil." } });
          continue;
        }
      }
      const result = await sendMail({ to: job.to, subject: job.subject, text: job.text });
      await db.emailOutbox.update({ where: { id }, data: { status: result.delivered ? "SENT" : "DEVELOPMENT_LOGGED", sentAt: result.delivered ? new Date() : null, lockedAt: null, lastError: result.delivered ? null : "SMTP yapılandırılmadı; yalnızca geliştirme günlüğüne yazıldı." } });
    } catch {
      await db.emailOutbox.update({ where: { id }, data: { status: job.attempts >= 5 ? "FAILED" : "PENDING", lockedAt: null, lastError: "E-posta gönderimi başarısız.", availableAt: new Date(Date.now() + Math.min(3600, 30 * 2 ** job.attempts) * 1000) } });
    }
  }
  return claimed.length;
}
