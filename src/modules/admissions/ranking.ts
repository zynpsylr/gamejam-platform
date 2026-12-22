/**
 * Aday sıralama kuralları (saf fonksiyonlar; veritabanına dokunmaz, birim testlidir).
 *
 * Puan: her aktif kriter için organizatör puanlarının ortalaması / kriterin en yüksek puanı, kriter ağırlıklarıyla
 * ağırlıklı ortalama alınarak 0–100 ölçeğine çevrilir. Öncelik kuralları (sınıf, önceki etkinliklerde kabul
 * edilmemiş olmak) etkinlik ayarındaki puanları ekler.
 * Sıra: toplam puan ↓, not ortalaması ↓, başvuru zamanı ↑ (eşitlik kuralı her çağrıda aynı sonucu verir).
 */
import type { ApplicationCategory, ApplicationStatus, StudentVerificationStatus } from "@/generated/prisma/enums";

export type RankingCriterion = { id: string; weight: number; maxScore: number };
export type RankingRules = { priorityGrades: number[]; gradePriorityBonus: number; previouslyNotAcceptedBonus: number };
export type RankingCandidate = {
  id: string;
  category: ApplicationCategory;
  grade: number;
  gpa: number;
  createdAt: Date;
  studentStatus: StudentVerificationStatus;
  previouslyNotAccepted: boolean;
  manualDecision: ApplicationStatus | null;
  /** Organizatörlerin kriter puanları: her değerlendirme için criterionId → puan. */
  reviews: Record<string, number>[];
};

export type ScoreBreakdown = { base: number; bonus: number; total: number; reviewCount: number };

const round2 = (value: number) => Math.round(value * 100) / 100;

export function scoreCandidate(candidate: RankingCandidate, criteria: RankingCriterion[], rules: RankingRules): ScoreBreakdown {
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  let weighted = 0;
  for (const criterion of criteria) {
    const values = candidate.reviews.map((r) => r[criterion.id]).filter((v): v is number => typeof v === "number");
    if (!values.length) continue;
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    weighted += criterion.weight * Math.min(1, Math.max(0, average / criterion.maxScore));
  }
  const base = totalWeight > 0 ? (weighted / totalWeight) * 100 : 0;
  const bonus =
    (rules.priorityGrades.includes(candidate.grade) ? rules.gradePriorityBonus : 0) +
    (candidate.previouslyNotAccepted ? rules.previouslyNotAcceptedBonus : 0);
  return { base: round2(base), bonus, total: round2(base + bonus), reviewCount: candidate.reviews.length };
}

export type Suggestion = Exclude<ApplicationStatus, "SUBMITTED" | "UNDER_REVIEW">;
type Decided = { suggestion: Suggestion | null; reason: string };
export type RankedCandidate<T extends RankingCandidate> = T & {
  score: ScoreBreakdown;
  /** Kategori içindeki sıra (yalnızca öğrenciliği doğrulanmış adaylar sıralanır). */
  position: number | null;
  suggestion: Suggestion | null;
  /** Öneri neden bu: kullanıcıya gösterilen kısa açıklama. */
  reason: string;
};

/**
 * Bir kategori için sıralama ve karar önerisi.
 * `seats`: bu kategoride hâlâ verilebilecek koltuk sayısı (kontenjan − aktif davet/onay).
 * Manuel kabuller önce koltuk alır; kalan koltuklar sıraya göre dağıtılır, sonrakiler yedek olur.
 * Öğrenciliği doğrulanamayanlar ret, kontrolü bekleyenler için öneri yapılmaz.
 */
export function rankCategory<T extends RankingCandidate>(candidates: T[], criteria: RankingCriterion[], rules: RankingRules, seats: number): RankedCandidate<T>[] {
  const scored = candidates.map((c) => ({ ...c, score: scoreCandidate(c, criteria, rules) }));
  const eligible = scored
    .filter((c) => c.studentStatus === "VERIFIED")
    .sort((a, b) => b.score.total - a.score.total || b.gpa - a.gpa || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
  let remaining = Math.max(0, seats);
  const decided = new Map<string, Decided>();
  for (const c of eligible) {
    if (c.manualDecision === "ACCEPTED") {
      decided.set(c.id, remaining > 0 ? { suggestion: "ACCEPTED", reason: "Gerekçeli manuel kabul" } : { suggestion: null, reason: "Manuel kabul için kontenjan yok" });
      if (remaining > 0) remaining -= 1;
    } else if (c.manualDecision === "REJECTED" || c.manualDecision === "WAITLISTED") {
      decided.set(c.id, { suggestion: c.manualDecision, reason: c.manualDecision === "REJECTED" ? "Gerekçeli manuel ret" : "Gerekçeli manuel yedek" });
    }
  }
  for (const c of eligible) {
    if (decided.has(c.id)) continue;
    if (remaining > 0) { decided.set(c.id, { suggestion: "ACCEPTED", reason: "Kontenjan içinde (asil)" }); remaining -= 1; }
    else decided.set(c.id, { suggestion: "WAITLISTED", reason: "Kontenjan dolu (yedek)" });
  }
  const ranked: RankedCandidate<T>[] = eligible.map((c, index) => ({ ...c, position: index + 1, ...decided.get(c.id)! }));
  for (const c of scored) {
    if (c.studentStatus === "VERIFIED") continue;
    ranked.push({ ...c, position: null, suggestion: c.studentStatus === "REJECTED" ? "REJECTED" : null, reason: c.studentStatus === "REJECTED" ? "Öğrencilik doğrulanamadı" : "Öğrencilik kontrolü bekleniyor" });
  }
  return ranked;
}

/** Bir davetin koltuk tutup tutmadığı: onaylanmış ya da süresi dolmamış davet. */
export function holdsSeat(admission: { status: string; responseDeadline: Date } | null, now: Date): boolean {
  if (!admission) return false;
  return admission.status === "CONFIRMED" || (admission.status === "INVITED" && admission.responseDeadline > now);
}
