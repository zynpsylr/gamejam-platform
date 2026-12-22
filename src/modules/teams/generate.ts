/**
 * Kurallara uygun, dengeli ve tekrarlanabilir rastgele takım oluşturma (saf fonksiyon, birim testli).
 * Her takıma tam olarak `programmersPerTeam` programcı ve `designersPerTeam` tasarımcı atanır.
 * Yeterli aday yoksa takım oluşturulmaz (kurala aykırı takım yerine hata). Fazla adaylar "atanmadı" listesine düşer.
 */
export type Category = "PROGRAMMER" | "DESIGNER";
export type Candidate = { userId: string; category: Category };
export type TeamRules = { teamCount: number; programmersPerTeam: number; designersPerTeam: number };
export type GeneratedTeam = { number: number; members: Candidate[] };
export type GenerationResult =
  | { ok: true; teams: GeneratedTeam[]; unassigned: Candidate[] }
  | { ok: false; reason: string };

/** mulberry32: aynı tohum aynı sonucu verir (ön izleme ile kesinleştirme arasında tutarlılık ve denetlenebilirlik). */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function validateRules(rules: TeamRules): string | null {
  if (rules.teamCount < 1) return "Takım sayısını girin.";
  if (rules.programmersPerTeam + rules.designersPerTeam < 1) return "Takım başına en az bir üye olmalı.";
  return null;
}

export function generateTeams(candidates: Candidate[], rules: TeamRules, seed: number): GenerationResult {
  const invalid = validateRules(rules);
  if (invalid) return { ok: false, reason: invalid };
  // Girdi sırası sonucu etkilemesin: önce kimliğe göre sırala, sonra tohumla karıştır.
  const sorted = [...candidates].sort((a, b) => a.userId.localeCompare(b.userId));
  const random = seededRandom(seed);
  const programmers = shuffle(sorted.filter((c) => c.category === "PROGRAMMER"), random);
  const designers = shuffle(sorted.filter((c) => c.category === "DESIGNER"), random);
  const needP = rules.teamCount * rules.programmersPerTeam;
  const needD = rules.teamCount * rules.designersPerTeam;
  const missing: string[] = [];
  if (programmers.length < needP) missing.push(`${needP} programcı gerekiyor, ${programmers.length} uygun aday var`);
  if (designers.length < needD) missing.push(`${needD} tasarımcı gerekiyor, ${designers.length} uygun aday var`);
  if (missing.length) return { ok: false, reason: "Kurallara uygun takım oluşturulamaz: " + missing.join("; ") + "." };
  const teams: GeneratedTeam[] = Array.from({ length: rules.teamCount }, (_, i) => ({
    number: i + 1,
    members: [
      ...programmers.slice(i * rules.programmersPerTeam, (i + 1) * rules.programmersPerTeam),
      ...designers.slice(i * rules.designersPerTeam, (i + 1) * rules.designersPerTeam),
    ],
  }));
  return { ok: true, teams, unassigned: [...programmers.slice(needP), ...designers.slice(needD)] };
}

/** Bir takımın kurala göre eksik/fazla üyesini açıklar (manuel değişikliklerden sonra uyarı için). */
export function compositionIssues(members: { category: Category }[], rules: TeamRules): string[] {
  const p = members.filter((m) => m.category === "PROGRAMMER").length;
  const d = members.length - p;
  const issues: string[] = [];
  if (p !== rules.programmersPerTeam) issues.push(`${p}/${rules.programmersPerTeam} programcı`);
  if (d !== rules.designersPerTeam) issues.push(`${d}/${rules.designersPerTeam} tasarımcı`);
  return issues;
}
