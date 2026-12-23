import { describe, expect, it } from "vitest";
import { countByDay, countBy, percent, topWithOther } from "@/modules/reports/rules";

describe("rapor hesapları", () => {
  it("gruplar, sabit sırada boş grupları 0 ile verir", () => {
    const rows = [{ k: "b" }, { k: "a" }, { k: "b" }];
    expect(countBy(rows, (r) => r.k)).toEqual([{ label: "b", value: 2 }, { label: "a", value: 1 }]);
    expect(countBy(rows, (r) => r.k, ["a", "b", "c"])).toEqual([{ label: "a", value: 1 }, { label: "b", value: 2 }, { label: "c", value: 0 }]);
  });
  it("ilk n grubu tutar, kalanları Diğer'de toplar; yüzde paydası 0 ise null", () => {
    expect(topWithOther([{ label: "x", value: 5 }, { label: "y", value: 3 }, { label: "z", value: 1 }], 1)).toEqual([{ label: "x", value: 5 }, { label: "Diğer", value: 4 }]);
    expect(percent(1, 3)).toBe(33);
    expect(percent(1, 0)).toBeNull();
  });
});

describe("günlük başvuru sayımı", () => {
  it("Türkiye gününe göre sayar, boş günleri 0 gösterir ve son günlerle sınırlar", () => {
    // 21:30 UTC, Türkiye'de ertesi gündür.
    const dates = ["2026-03-01T10:00:00Z", "2026-03-01T21:30:00Z", "2026-03-04T08:00:00Z", "2026-03-04T09:00:00Z"].map((d) => new Date(d));
    expect(countByDay(dates)).toEqual([{ day: "2026-03-01", value: 1 }, { day: "2026-03-02", value: 1 }, { day: "2026-03-03", value: 0 }, { day: "2026-03-04", value: 2 }]);
    expect(countByDay(dates, 2).map((d) => d.day)).toEqual(["2026-03-03", "2026-03-04"]);
    expect(countByDay([])).toEqual([]);
  });
});
