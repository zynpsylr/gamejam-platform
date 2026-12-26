type Criterion = { id: string; maxScore: number; weight: number };
type Scored = { gameId: string; scores: { criterionId: string; score: number }[] };

/**
 * Onaylı değerlendirmelerden oyun puanı (0–100): her değerlendirme için Σ(puan/en yüksek × ağırlık) / Σ ağırlık × 100,
 * oyun puanı bu değerlerin ortalamasıdır.
 * Eşitlik kuralı: puanlar eşitse ölçüt ortalamaları ağırlığı en yüksek ölçütten başlayarak karşılaştırılır (eşit ağırlıkta ölçüt sırası).
 * Hepsi eşitse oyunlar aynı sırayı paylaşır ve alfabetik listelenir. `tieBroken`: sıra eşitlik kuralıyla belirlendi.
 */
export function computeResults<G extends { id: string; title: string }>(games: G[], criteria: Criterion[], evaluations: Scored[]) {
  const totalWeight = criteria.reduce((n, c) => n + c.weight, 0);
  const byCriterion = new Map(criteria.map((c) => [c.id, c]));
  const rows = games.map((game) => {
    const own = evaluations.filter((e) => e.gameId === game.id);
    const values = own.map((e) => {
      if (!totalWeight) return 0;
      const sum = e.scores.reduce((n, s) => { const c = byCriterion.get(s.criterionId); return c ? n + (Math.min(s.score, c.maxScore) / c.maxScore) * c.weight : n; }, 0);
      return (sum / totalWeight) * 100;
    });
    const perCriterion = criteria.map((c) => {
      const list = own.map((e) => e.scores.find((s) => s.criterionId === c.id)?.score).filter((v): v is number => v !== undefined);
      return { criterionId: c.id, average: list.length ? list.reduce((a, b) => a + b, 0) / list.length : null };
    });
    return { game, evaluations: own.length, score: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, perCriterion };
  });
  const priority = criteria.map((c, index) => ({ weight: c.weight, index })).sort((a, b) => b.weight - a.weight || a.index - b.index).map((c) => c.index);
  const sameScore = (a: (typeof rows)[number], b: (typeof rows)[number]) => Math.abs((a.score ?? -1) - (b.score ?? -1)) <= 1e-9;
  const compareCriteria = (a: (typeof rows)[number], b: (typeof rows)[number]) => {
    for (const i of priority) {
      const diff = (b.perCriterion[i].average ?? -1) - (a.perCriterion[i].average ?? -1);
      if (Math.abs(diff) > 1e-9) return diff;
    }
    return 0;
  };
  rows.sort((a, b) => (sameScore(a, b) ? compareCriteria(a, b) || a.game.title.localeCompare(b.game.title, "tr") : (b.score ?? -1) - (a.score ?? -1)));
  let rank = 0;
  return rows.map((row, i) => {
    if (row.score === null) return { ...row, rank: null, tieBroken: false };
    if (i === 0 || !sameScore(rows[i - 1], row) || compareCriteria(rows[i - 1], row) !== 0) rank = i + 1;
    const neighbours = [rows[i - 1], rows[i + 1]].filter((r) => r && r.score !== null);
    return { ...row, rank, tieBroken: neighbours.some((r) => sameScore(r, row) && compareCriteria(r, row) !== 0) };
  });
}

type Window = { juryStartsAt: Date | null; juryEndsAt: Date | null };
export function juryWindow(event: Window, now = new Date()) {
  const open = !!event.juryStartsAt && event.juryStartsAt <= now && (!event.juryEndsAt || now <= event.juryEndsAt);
  return { open, notStarted: !event.juryStartsAt || event.juryStartsAt > now, ended: !!event.juryEndsAt && now > event.juryEndsAt };
}

export function voteWindow(event: { publicVoteStartsAt: Date | null; publicVoteEndsAt: Date | null }, now = new Date()) {
  const open = !!event.publicVoteStartsAt && !!event.publicVoteEndsAt && event.publicVoteStartsAt <= now && now <= event.publicVoteEndsAt;
  return { open, startsAt: event.publicVoteStartsAt, endsAt: event.publicVoteEndsAt, ended: !!event.publicVoteEndsAt && now > event.publicVoteEndsAt };
}

/** Taslakta puanlar eksik olabilir; onayda her etkin ölçüt 0..en yüksek aralığında tam sayı olmalı. */
export function validateScores(criteria: Criterion[], scores: Record<string, number | null>, submit: boolean) {
  const errors: Record<string, string[]> = {};
  for (const c of criteria) {
    const v = scores[c.id];
    if (v === null || v === undefined) { if (submit) errors["score_" + c.id] = ["Puan verin."]; continue; }
    if (!Number.isInteger(v) || v < 0 || v > c.maxScore) errors["score_" + c.id] = [`0–${c.maxScore} arası tam sayı girin.`];
  }
  for (const key of Object.keys(scores)) if (!criteria.some((c) => c.id === key)) errors["score_" + key] = ["Geçersiz ölçüt."];
  return errors;
}

export const DEFAULT_CRITERIA = [
  { name: "Eğlence ve oynanış", description: "Oyun oynaması keyifli ve anlaşılır mı?", maxScore: 10, weight: 25 },
  { name: "Tema uyumu", description: "Yarışma temasını ne kadar iyi yorumluyor?", maxScore: 10, weight: 20 },
  { name: "Özgünlük", description: "Fikir ve mekanikler ne kadar yenilikçi?", maxScore: 10, weight: 20 },
  { name: "Görsel ve ses", description: "Sanat yönetimi, ses ve atmosfer.", maxScore: 10, weight: 20 },
  { name: "Teknik uygulama", description: "Kararlılık, performans ve kontrol hissi.", maxScore: 10, weight: 15 },
] as const;
