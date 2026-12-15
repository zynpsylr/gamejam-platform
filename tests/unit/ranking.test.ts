import { describe, expect, it } from "vitest";
import { holdsSeat, rankCategory, scoreCandidate, type RankingCandidate } from "@/modules/admissions/ranking";

const criteria = [
  { id: "a", weight: 60, maxScore: 10 },
  { id: "b", weight: 40, maxScore: 5 },
];
const rules = { priorityGrades: [2, 3], gradePriorityBonus: 0, previouslyNotAcceptedBonus: 0 };
let n = 0;
function candidate(overrides: Partial<RankingCandidate> = {}): RankingCandidate {
  n += 1;
  return { id: "id-" + String(n).padStart(3, "0"), category: "PROGRAMMER", grade: 1, gpa: 3, createdAt: new Date(2027, 0, n), studentStatus: "VERIFIED", previouslyNotAccepted: false, manualDecision: null, reviews: [{ a: 5, b: 5 }], ...overrides };
}

describe("aday puanı", () => {
  it("kriter puanlarının ortalamasını ağırlıklarla 0–100 ölçeğine çevirir", () => {
    // a: (10+6)/2=8 → 0.8×60=48 ; b: (5+3)/2=4 → 0.8×40=32 → 80
    expect(scoreCandidate(candidate({ reviews: [{ a: 10, b: 5 }, { a: 6, b: 3 }] }), criteria, rules)).toEqual({ base: 80, bonus: 0, total: 80, reviewCount: 2 });
  });
  it("değerlendirmesi olmayan adaya 0 verir; ağırlık yoksa 0 döner", () => {
    expect(scoreCandidate(candidate({ reviews: [] }), criteria, rules).total).toBe(0);
    expect(scoreCandidate(candidate(), [], rules).total).toBe(0);
  });
  it("öncelik kurallarını yapılandırıldığı kadar ekler", () => {
    const r = { priorityGrades: [2, 3], gradePriorityBonus: 5, previouslyNotAcceptedBonus: 3 };
    expect(scoreCandidate(candidate({ grade: 2, previouslyNotAccepted: true, reviews: [{ a: 10, b: 5 }] }), criteria, r)).toMatchObject({ base: 100, bonus: 8, total: 108 });
    expect(scoreCandidate(candidate({ grade: 4, reviews: [{ a: 10, b: 5 }] }), criteria, r).bonus).toBe(0);
  });
});

describe("kategori sıralaması", () => {
  it("puana göre sıralar; eşitlikte not ortalaması, sonra başvuru zamanı belirler", () => {
    const early = candidate({ gpa: 3.5 });
    const late = candidate({ gpa: 3.5 });
    const highGpa = candidate({ gpa: 3.9 });
    const best = candidate({ reviews: [{ a: 10, b: 5 }] });
    const ranked = rankCategory([late, early, highGpa, best], criteria, rules, 2);
    expect(ranked.map((r) => r.id)).toEqual([best.id, highGpa.id, early.id, late.id]);
    expect(ranked.map((r) => r.suggestion)).toEqual(["ACCEPTED", "ACCEPTED", "WAITLISTED", "WAITLISTED"]);
    expect(ranked.map((r) => r.position)).toEqual([1, 2, 3, 4]);
  });
  it("manuel kabul önce koltuk alır, manuel ret koltuk almaz", () => {
    const top = candidate({ reviews: [{ a: 10, b: 5 }] });
    const rejected = candidate({ reviews: [{ a: 9, b: 5 }], manualDecision: "REJECTED" });
    const low = candidate({ reviews: [{ a: 1, b: 1 }], manualDecision: "ACCEPTED" });
    const mid = candidate({ reviews: [{ a: 6, b: 3 }] });
    const ranked = rankCategory([top, rejected, low, mid], criteria, rules, 2);
    const byId = Object.fromEntries(ranked.map((r) => [r.id, r.suggestion]));
    expect(byId).toEqual({ [top.id]: "ACCEPTED", [rejected.id]: "REJECTED", [low.id]: "ACCEPTED", [mid.id]: "WAITLISTED" });
  });
  it("kontenjan yetmeyen manuel kabulü kararsız bırakır", () => {
    const ranked = rankCategory([candidate({ manualDecision: "ACCEPTED" })], criteria, rules, 0);
    expect(ranked[0].suggestion).toBeNull();
  });
  it("öğrenciliği doğrulanamayanı reddeder, bekleyeni sıralamaz", () => {
    const rejected = candidate({ studentStatus: "REJECTED", reviews: [{ a: 10, b: 5 }] });
    const pending = candidate({ studentStatus: "PENDING" });
    const ranked = rankCategory([rejected, pending], criteria, rules, 5);
    expect(ranked.find((r) => r.id === rejected.id)).toMatchObject({ position: null, suggestion: "REJECTED" });
    expect(ranked.find((r) => r.id === pending.id)).toMatchObject({ position: null, suggestion: null });
  });
  it("negatif koltuk sayısını sıfır kabul eder", () => {
    expect(rankCategory([candidate()], criteria, rules, -3)[0].suggestion).toBe("WAITLISTED");
  });
});

describe("koltuk", () => {
  const now = new Date("2027-01-10T10:00:00Z");
  it("onaylanmış ve süresi dolmamış davet koltuk tutar; süresi dolan, reddedilen tutmaz", () => {
    expect(holdsSeat({ status: "CONFIRMED", responseDeadline: new Date(0) }, now)).toBe(true);
    expect(holdsSeat({ status: "INVITED", responseDeadline: new Date("2027-01-11T00:00:00Z") }, now)).toBe(true);
    expect(holdsSeat({ status: "INVITED", responseDeadline: new Date("2027-01-10T09:59:59Z") }, now)).toBe(false);
    expect(holdsSeat({ status: "DECLINED", responseDeadline: new Date("2027-02-01T00:00:00Z") }, now)).toBe(false);
    expect(holdsSeat(null, now)).toBe(false);
  });
});
