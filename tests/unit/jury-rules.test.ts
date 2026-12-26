import { describe, expect, it } from "vitest";
import { computeResults, juryWindow, validateScores, voteWindow } from "@/modules/jury/rules";

const criteria = [{ id: "a", maxScore: 10, weight: 60 }, { id: "b", maxScore: 5, weight: 40 }];
const games = [{ id: "g1", title: "Beta" }, { id: "g2", title: "Alfa" }, { id: "g3", title: "Gama" }];

describe("jüri puanlama", () => {
  it("ağırlıklı ve ölçeğe göre normalize puan, ortalama ve eşitlikte sıra", () => {
    const rows = computeResults(games, criteria, [
      { gameId: "g1", scores: [{ criterionId: "a", score: 10 }, { criterionId: "b", score: 5 }] },
      { gameId: "g1", scores: [{ criterionId: "a", score: 5 }, { criterionId: "b", score: 0 }] },
      { gameId: "g2", scores: [{ criterionId: "a", score: 5 }, { criterionId: "b", score: 5 }] },
    ]);
    expect(rows.map((r) => [r.game.id, r.rank, r.score === null ? null : Math.round(r.score)])).toEqual([["g2", 1, 70], ["g1", 2, 65], ["g3", null, null]]);
    expect(rows[1].perCriterion.find((p) => p.criterionId === "a")?.average).toBe(7.5);
  });
  it("eşit puanda aynı sıra verilir", () => {
    const rows = computeResults(games.slice(0, 2), criteria, [
      { gameId: "g1", scores: [{ criterionId: "a", score: 5 }, { criterionId: "b", score: 5 }] },
      { gameId: "g2", scores: [{ criterionId: "a", score: 5 }, { criterionId: "b", score: 5 }] },
    ]);
    expect(rows.map((r) => r.rank)).toEqual([1, 1]);
    expect(rows[0].game.title).toBe("Alfa");
  });
  it("onayda tüm puanlar zorunlu ve aralıkta; taslakta eksik olabilir", () => {
    expect(validateScores(criteria, { a: 3 }, false)).toEqual({});
    expect(Object.keys(validateScores(criteria, { a: 3 }, true))).toEqual(["score_b"]);
    expect(Object.keys(validateScores(criteria, { a: 11, b: 2 }, true))).toEqual(["score_a"]);
    expect(Object.keys(validateScores(criteria, { a: 1, b: 2, x: 1 }, true))).toEqual(["score_x"]);
  });
  it("jüri ve oylama pencereleri", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const h = (n: number) => new Date(now.getTime() + n * 3_600_000);
    expect(juryWindow({ juryStartsAt: h(-1), juryEndsAt: h(1) }, now).open).toBe(true);
    expect(juryWindow({ juryStartsAt: h(1), juryEndsAt: null }, now)).toMatchObject({ open: false, notStarted: true });
    expect(juryWindow({ juryStartsAt: h(-3), juryEndsAt: h(-1) }, now)).toMatchObject({ open: false, ended: true });
    expect(voteWindow({ publicVoteStartsAt: h(-1), publicVoteEndsAt: null }, now).open).toBe(false);
  });

  it("eşit puanda ağırlığı yüksek ölçütün ortalaması öne geçirir", () => {
    const equal = [{ id: "a", maxScore: 10, weight: 50 }, { id: "b", maxScore: 10, weight: 30 }, { id: "c", maxScore: 10, weight: 20 }];
    // 5*50+5*30+5*20 = 500 = 2*50+10*30+5*20
    const rows = computeResults(games.slice(0, 2), equal, [
      { gameId: "g2", scores: [{ criterionId: "a", score: 2 }, { criterionId: "b", score: 10 }, { criterionId: "c", score: 5 }] },
      { gameId: "g1", scores: [{ criterionId: "a", score: 5 }, { criterionId: "b", score: 5 }, { criterionId: "c", score: 5 }] },
    ]);
    expect(rows.map((r) => [r.game.id, r.rank, r.tieBroken])).toEqual([["g1", 1, true], ["g2", 2, true]]);
  });
});
