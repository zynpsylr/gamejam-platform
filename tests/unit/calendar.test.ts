import { describe, expect, it } from "vitest";
import { dayKey, monthWeeks, parseMonth, shiftMonth } from "@/utils/calendar";
import { describeUserAgent } from "@/utils/user-agent";

describe("takvim", () => {
  it("haftalar pazartesi başlar ve ayın tamamını kapsar", () => {
    const weeks = monthWeeks("2026-02");
    expect(weeks[0][0]).toBe("2026-01-26");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter((d) => d.startsWith("2026-02"))).toHaveLength(28);
    // 1 Haziran 2026 pazartesidir: fazladan boş hafta eklenmez.
    expect(monthWeeks("2026-06")[0][0]).toBe("2026-06-01");
    expect(monthWeeks("2027-02")).toHaveLength(4);
  });
  it("ay geçişi yıl sınırını aşar; geçersiz ay şimdiki aya döner", () => {
    expect([shiftMonth("2026-12", 1), shiftMonth("2026-01", -1)]).toEqual(["2027-01", "2025-12"]);
    const now = new Date("2026-12-31T22:00:00Z");
    expect(parseMonth("2026-13", now)).toBe("2027-01");
    expect(parseMonth("2026-05", now)).toBe("2026-05");
    expect(dayKey(now)).toBe("2027-01-01");
  });
  it("tarayıcı bilgisi kısa ada çevrilir", () => {
    expect(describeUserAgent("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0")).toBe("Edge · Windows");
    expect(describeUserAgent(null)).toBe("Bilinmeyen cihaz");
  });
});
