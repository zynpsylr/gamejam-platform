import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { discardStagedTranscript } from "@/lib/storage";
import { storage } from "@/lib/storage-backend";
import { UPLOAD_URL_PREFIX } from "@/config/uploads";
import { writeAudit } from "@/modules/audit/service";

const REMOVED = "Kişisel veri silindi";

export function retentionCutoff(months: number, now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  return cutoff;
}

export type RetentionResult = { cutoff: Date; events: { id: string; name: string; applications: number }[]; files: number; emails: number };

/**
 * Bitişinin üzerinden `months` ay geçen etkinliklerin başvurularındaki kişisel verileri geri alınamaz biçimde siler:
 * ad, e-posta, öğrenci no, telefon, not ortalaması, bağlantılar, serbest metinler, değerlendirme notları ve transkriptler.
 * Satır; fakülte, sınıf, kategori ve sonuçla kalır, böylece raporlar bozulmaz. Kullanıcı hesapları, sertifikalar ve
 * hakedişler kapsam dışıdır. `dryRun` hiçbir şeyi değiştirmeden etkilenecek kayıtları sayar.
 */
export async function applyRetention(months: number, { dryRun = false, now = new Date() } = {}): Promise<RetentionResult> {
  const cutoff = retentionCutoff(months, now);
  const events = await db.event.findMany({
    where: { endsAt: { lt: cutoff }, OR: [{ applications: { some: { anonymizedAt: null } } }, { applicationAccesses: { some: {} } }] },
    select: { id: true, name: true, _count: { select: { applications: { where: { anonymizedAt: null } } } } },
  });
  const oldEmails = { createdAt: { lt: cutoff }, status: { in: ["SENT" as const, "DEVELOPMENT_LOGGED" as const, "FAILED" as const] } };
  const result: RetentionResult = { cutoff, events: events.map((e) => ({ id: e.id, name: e.name, applications: e._count.applications })), files: 0, emails: 0 };
  if (dryRun) {
    result.files = await db.storedFile.count({ where: { application: { eventId: { in: events.map((e) => e.id) }, anonymizedAt: null } } });
    result.emails = await db.emailOutbox.count({ where: oldEmails });
    return result;
  }
  for (const event of events) {
    const applications = await db.application.findMany({ where: { eventId: event.id, anonymizedAt: null }, select: { id: true, manualDecision: true, files: { select: { id: true, storageKey: true } } } });
    const files = applications.flatMap((a) => a.files);
    await db.$transaction(async (tx) => {
      for (const a of applications) {
        await tx.application.update({
          where: { id: a.id },
          data: {
            fullName: "Silinmiş başvuru", email: `${a.id}@silindi.invalid`, studentNumber: `silindi-${a.id}`, phone: "", gpa: 0,
            github: null, portfolio: null, technologies: null, motivation: null, studentReviewNote: null, publicResult: null,
            manualDecisionReason: a.manualDecision ? REMOVED : null, anonymizedAt: now, version: { increment: 1 },
          },
        });
      }
      const ids = applications.map((a) => a.id);
      await tx.applicationAnswer.updateMany({ where: { applicationId: { in: ids } }, data: { value: "" } });
      await tx.applicationReview.updateMany({ where: { applicationId: { in: ids } }, data: { note: null } });
      await tx.storedFile.deleteMany({ where: { id: { in: files.map((f) => f.id) } } });
      await tx.applicationAccess.deleteMany({ where: { eventId: event.id } });
      await writeAudit(tx, { actorId: null, eventId: event.id, action: "retention.applications_anonymized", entityType: "Event", entityId: event.id, metadata: { applications: applications.length, files: files.length, months } });
    }, { timeout: 120_000 });
    // Kayıt silindikten sonra dosya silinemezse dosya sahipsiz kalır ve `npm run storage:cleanup` ile bulunur.
    for (const file of files) await discardStagedTranscript(file.storageKey);
    result.files += files.length;
  }
  result.emails = (await db.emailOutbox.deleteMany({ where: oldEmails })).count;
  return result;
}

/** İşçinin günlük çağrısı. DATA_RETENTION_MONTHS tanımlı değilse hiçbir şey yapmaz. */
export async function runScheduledRetention(now = new Date()) {
  const months = env().DATA_RETENTION_MONTHS;
  return months ? applyRetention(months, { now }) : null;
}

const HOUR = 3_600_000;
const NAME = "[0-9a-f-]{36}";
const OWNED_KEY = new RegExp(`^(?:(?<transcript>${NAME}\\.pdf)|images/(?<image>${NAME}\\.webp)|materials/(?<material>${NAME}\\.[a-z]{3,4})|games/(?<game>${NAME})/.+)$`);

/**
 * Depoda olup veritabanında kaydı bulunmayan dosyaları bulur (ör. yükleme sırasında sunucu kapandıysa).
 * Yalnızca uygulamanın ad kalıbına uyan ve 24 saatten eski dosyalara bakar. `apply` verilmezse hiçbir şey silinmez.
 */
export async function cleanupOrphanFiles({ apply = false, now = new Date() } = {}) {
  const objects = (await storage().list()).filter((o) => now.getTime() - o.modifiedAt.getTime() > 24 * HOUR);
  // Kayıtlar depo listelendikten sonra okunur: arada eklenen bir dosya sahipsiz sayılmaz.
  const [transcripts, media, sponsors, games, shots, versions, materials, users, themes, teams] = await Promise.all([
    db.storedFile.findMany({ select: { storageKey: true } }),
    db.mediaItem.findMany({ where: { storageKey: { not: null } }, select: { storageKey: true } }),
    db.sponsor.findMany({ where: { logoKey: { not: null } }, select: { logoKey: true } }),
    db.game.findMany({ where: { coverKey: { not: null } }, select: { coverKey: true } }),
    db.gameScreenshot.findMany({ select: { storageKey: true } }),
    db.gameVersion.findMany({ select: { id: true } }),
    db.trainingMaterial.findMany({ where: { storageKey: { not: null } }, select: { storageKey: true } }),
    db.user.findMany({ where: { image: { startsWith: UPLOAD_URL_PREFIX } }, select: { image: true } }),
    db.eventTheme.findMany({ select: { logoUrl: true, coverImageUrl: true, mascotImageUrl: true } }),
    db.team.findMany({ where: { logoUrl: { startsWith: UPLOAD_URL_PREFIX } }, select: { logoUrl: true } }),
  ]);
  const uploads = [...users.map((u) => u.image), ...teams.map((t) => t.logoUrl), ...themes.flatMap((t) => [t.logoUrl, t.coverImageUrl, t.mascotImageUrl])]
    .filter((url): url is string => !!url?.startsWith(UPLOAD_URL_PREFIX)).map((url) => url.slice(UPLOAD_URL_PREFIX.length));
  const known = {
    transcript: new Set(transcripts.map((f) => f.storageKey)),
    image: new Set([...media.map((m) => m.storageKey!), ...sponsors.map((s) => s.logoKey!), ...games.map((g) => g.coverKey!), ...shots.map((s) => s.storageKey), ...uploads]),
    material: new Set(materials.map((m) => m.storageKey!)),
    game: new Set(versions.map((v) => v.id)),
  };
  const orphans = objects.map((o) => o.key).filter((key) => {
    const owner = OWNED_KEY.exec(key)?.groups;
    if (!owner) return false;
    const kind = (Object.keys(known) as (keyof typeof known)[]).find((k) => owner[k]);
    return !!kind && !known[kind].has(owner[kind]);
  });
  if (apply) for (const key of orphans) await storage().remove(key);
  return { orphans, removed: apply ? orphans.length : 0 };
}
