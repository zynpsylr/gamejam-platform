import { describe, expect, it } from "vitest";
import { compositionIssues, generateTeams, type Candidate } from "@/modules/teams/generate";

const people = (n: number, category: Candidate["category"], prefix: string) => Array.from({ length: n }, (_, i) => ({ userId: `${prefix}-${String(i).padStart(2, "0")}`, category }));
const rules = { teamCount: 8, programmersPerTeam: 2, designersPerTeam: 1 };

describe("takım oluşturma", () => {
  it("16 programcı ve 8 tasarımcıyla 2+1 kuralına uygun 8 takım kurar; herkes tam bir kez yer alır", () => {
    const result = generateTeams([...people(16, "PROGRAMMER", "p"), ...people(8, "DESIGNER", "d")], rules, 42);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.teams).toHaveLength(8);
    for (const team of result.teams) expect(compositionIssues(team.members, rules)).toEqual([]);
    const ids = result.teams.flatMap((t) => t.members.map((m) => m.userId));
    expect(new Set(ids).size).toBe(24);
    expect(result.unassigned).toEqual([]);
  });
  it("yetersiz tasarımcı varsa kurala aykırı takım oluşturmaz", () => {
    const result = generateTeams([...people(16, "PROGRAMMER", "p"), ...people(7, "DESIGNER", "d")], rules, 1);
    expect(result).toEqual({ ok: false, reason: expect.stringContaining("8 tasarımcı gerekiyor, 7 uygun aday var") });
  });
  it("aynı tohum aynı sonucu, farklı tohum farklı dağılımı verir; girdi sırası etkilemez", () => {
    const list = [...people(16, "PROGRAMMER", "p"), ...people(8, "DESIGNER", "d")];
    const a = generateTeams(list, rules, 7);
    const b = generateTeams([...list].reverse(), rules, 7);
    const c = generateTeams(list, rules, 8);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it("fazla adayları atanmadı listesine bırakır", () => {
    const result = generateTeams([...people(5, "PROGRAMMER", "p"), ...people(3, "DESIGNER", "d")], { teamCount: 2, programmersPerTeam: 2, designersPerTeam: 1 }, 3);
    expect(result.ok && result.unassigned.map((u) => u.category).sort()).toEqual(["DESIGNER", "PROGRAMMER"]);
  });
  it("geçersiz kuralları reddeder", () => {
    expect(generateTeams([], { teamCount: 0, programmersPerTeam: 2, designersPerTeam: 1 }, 1).ok).toBe(false);
    expect(generateTeams([], { teamCount: 2, programmersPerTeam: 0, designersPerTeam: 0 }, 1).ok).toBe(false);
  });
});
