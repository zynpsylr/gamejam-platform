import { describe, expect, it } from "vitest";
import { countBy, percent, topWithOther } from "@/modules/reports/rules";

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
