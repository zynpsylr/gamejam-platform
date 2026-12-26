import "server-only";
import { db as defaultDb, type DbTx } from "@/lib/db";

export type ArchiveCheck = { key: string; label: string; count: number; blocking: boolean; href: string };

/**
 * Arşivlemeden önce açık kalan işler. Arşivden sonra değiştirilemeyecek kayıtlar (bekleyen hakediş/süre bildirimi,
 * onay bekleyen oyun ve medya, açık değerlendirme) arşivlemeyi engeller; diğerleri uyarıdır.
 */
export async function archiveReadiness(eventId: string, db: DbTx = defaultDb): Promise<ArchiveCheck[]> {
  const base = `/admin/events/${eventId}`;
  const [durations, payments, games, media, reports, drafts, results, allocations, tasks, certificates, transactions] = await Promise.all([
    db.trainingDurationApproval.count({ where: { training: { eventId }, status: "REPORTED" } }),
    db.instructorPayment.count({ where: { eventId, status: { in: ["PENDING", "APPROVED"] } } }),
    db.game.count({ where: { eventId, finalVersionId: { not: null }, publishStatus: "PENDING" } }),
    db.mediaItem.count({ where: { eventId, status: "PENDING" } }),
    db.mediaReport.count({ where: { status: "OPEN", item: { eventId } } }),
    db.evaluation.count({ where: { assignment: { eventId, isActive: true }, status: "DRAFT" } }),
    db.event.findUnique({ where: { id: eventId }, select: { resultsPublishedAt: true, _count: { select: { awards: { where: { isActive: true } } } } } }),
    db.equipmentAllocation.count({ where: { eventId, returnedAt: null } }),
    db.organizationTask.count({ where: { eventId, status: { in: ["TODO", "IN_PROGRESS"] } } }),
    db.certificate.count({ where: { eventId, status: "VALID" } }),
    db.budgetTransaction.count({ where: { eventId, status: "ACTIVE" } }),
  ]);
  return [
    { key: "durations", label: "Onay bekleyen eğitmen süre bildirimi", count: durations, blocking: true, href: base + "/payments" },
    { key: "payments", label: "Ödenmemiş veya iptal edilmemiş hakediş", count: payments, blocking: true, href: base + "/payments" },
    { key: "games", label: "Yayın onayı bekleyen oyun", count: games, blocking: true, href: base + "/games" },
    { key: "media", label: "Onay bekleyen medya", count: media, blocking: true, href: base + "/media" },
    { key: "reports", label: "Çözülmemiş içerik bildirimi", count: reports, blocking: true, href: base + "/media" },
    { key: "drafts", label: "Taslakta kalan jüri değerlendirmesi", count: drafts, blocking: false, href: base + "/jury" },
    { key: "results", label: "Ödül var ama sonuçlar yayınlanmadı", count: results && results._count.awards > 0 && !results.resultsPublishedAt ? 1 : 0, blocking: false, href: base + "/jury" },
    { key: "allocations", label: "İade alınmamış ekipman (arşivden sonra da alınabilir)", count: allocations, blocking: false, href: base + "/resources" },
    { key: "tasks", label: "Açık organizasyon görevi", count: tasks, blocking: false, href: base + "/tasks" },
    { key: "certificates", label: "Henüz sertifika verilmedi", count: certificates ? 0 : 1, blocking: false, href: base + "/certificates" },
    { key: "budget", label: "Bütçe kaydı girilmedi", count: transactions ? 0 : 1, blocking: false, href: base + "/sponsors" },
  ];
}
