import "server-only";
import type { ApplicationCategory } from "@/generated/prisma/enums";
import { db, type DbTx } from "@/lib/db";
import { type Actor, requireEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { rankCategory, type RankingCandidate, type RankingRules } from "./ranking";

export const CATEGORIES = ["PROGRAMMER", "DESIGNER"] as const satisfies readonly ApplicationCategory[];
export const DEFAULT_RULES: RankingRules = { priorityGrades: [2, 3], gradePriorityBonus: 0, previouslyNotAcceptedBonus: 0 };

/** Koltuk tutan kabul: davet yok (eski kayıt), onaylanmış ya da süresi dolmamış davet. */
export function seatHolderWhere(eventId: string, category: ApplicationCategory, now: Date) {
  return {
    eventId,
    category,
    status: "ACCEPTED" as const,
    OR: [{ admission: null }, { admission: { status: "CONFIRMED" as const } }, { admission: { status: "INVITED" as const, responseDeadline: { gt: now } } }],
  };
}

export async function countHeldSeats(client: DbTx, eventId: string, category: ApplicationCategory, now: Date) {
  return client.application.count({ where: seatHolderWhere(eventId, category, now) });
}

/**
 * Yayınlanmamış başvuruların kategori bazında sıralaması ve karar önerisi.
 * Hem yönetim ekranı hem de toplu sonuç yayınlama aynı fonksiyonu kullanır (ekranda görülen, yayınlanandır).
 */
export async function loadRanking(client: DbTx, eventId: string, now: Date) {
  const event = await client.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      settings: { select: { programmerQuota: true, designerQuota: true } },
      applicationSettings: { select: { priorityGrades: true, gradePriorityBonus: true, previouslyNotAcceptedBonus: true, invitationResponseHours: true } },
      applicationCriteria: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, weight: true, maxScore: true } },
    },
  });
  if (!event) throw new NotFoundError();
  const rules: RankingRules = event.applicationSettings ?? DEFAULT_RULES;
  const pending = await client.application.findMany({
    where: { eventId, resultPublishedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true, fullName: true, studentNumber: true, category: true, grade: true, gpa: true, createdAt: true, studentStatus: true, manualDecision: true, manualDecisionReason: true, version: true,
      reviews: { select: { scores: { select: { criterionId: true, score: true } } } },
    },
  });
  // Önceki etkinliklerde (bu başvurudan önce) sonucu açıklanmış ve kabul edilmemiş aynı öğrenci numarası.
  const previous = pending.length
    ? await client.application.findMany({
        where: { eventId: { not: eventId }, studentNumber: { in: pending.map((a) => a.studentNumber) }, resultPublishedAt: { not: null }, status: { in: ["REJECTED", "WAITLISTED"] } },
        select: { studentNumber: true, createdAt: true },
      })
    : [];
  const firstRejection = new Map<string, Date>();
  for (const p of previous) {
    const known = firstRejection.get(p.studentNumber);
    if (!known || p.createdAt < known) firstRejection.set(p.studentNumber, p.createdAt);
  }
  const candidates = pending.map((a) => ({
    ...a,
    gpa: Number(a.gpa),
    previouslyNotAccepted: (firstRejection.get(a.studentNumber) ?? a.createdAt) < a.createdAt,
    reviews: a.reviews.map((r) => Object.fromEntries(r.scores.map((s) => [s.criterionId, s.score]))),
  })) satisfies RankingCandidate[];
  const categories = await Promise.all(
    CATEGORIES.map(async (category) => {
      const quota = category === "PROGRAMMER" ? event.settings?.programmerQuota ?? 0 : event.settings?.designerQuota ?? 0;
      const held = await countHeldSeats(client, eventId, category, now);
      const rows = rankCategory(candidates.filter((c) => c.category === category), event.applicationCriteria, rules, quota - held);
      return { category, quota, held, rows };
    }),
  );
  return { criteria: event.applicationCriteria, rules: { ...rules, invitationResponseHours: event.applicationSettings?.invitationResponseHours ?? 72 }, categories };
}

/** Yönetim: değerlendirme ve sıralama ekranı. */
export async function getRankingPage(actor: Actor, eventId: string, now = new Date()) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: {
      id: true, name: true, phase: true, publishStatus: true,
      applicationSettings: { select: { priorityGrades: true, gradePriorityBonus: true, previouslyNotAcceptedBonus: true, invitationResponseHours: true } },
      applicationCriteria: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, description: true, weight: true, maxScore: true, isActive: true, sortOrder: true, _count: { select: { scores: true } } } },
    },
  });
  if (!event) throw new NotFoundError();
  const [ranking, published] = await Promise.all([
    loadRanking(db, eventId, now),
    db.application.findMany({
      where: { eventId, resultPublishedAt: { not: null } },
      orderBy: [{ category: "asc" }, { rankPosition: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      select: { id: true, fullName: true, category: true, status: true, rankScore: true, rankPosition: true, resultPublishedAt: true, admission: { select: { status: true, responseDeadline: true, respondedAt: true } } },
    }),
  ]);
  return { event, ranking, published };
}

/** Başvuru detayında değerlendirme alanı: kriterler, tüm organizatör puanları ve aktörün kendi değerlendirmesi. */
export async function getApplicationReviews(actor: Actor, eventId: string, applicationId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const [criteria, reviews, admission] = await Promise.all([
    db.applicationCriterion.findMany({ where: { eventId, isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, description: true, weight: true, maxScore: true } }),
    db.applicationReview.findMany({
      where: { applicationId, application: { eventId } },
      orderBy: { createdAt: "asc" },
      select: { id: true, note: true, updatedAt: true, reviewer: { select: { id: true, name: true } }, scores: { select: { criterionId: true, score: true } } },
    }),
    db.admission.findFirst({ where: { applicationId, eventId }, select: { status: true, responseDeadline: true, respondedAt: true, user: { select: { id: true, email: true } } } }),
  ]);
  return { criteria, reviews, own: reviews.find((r) => r.reviewer.id === actor.id) ?? null, admission };
}
