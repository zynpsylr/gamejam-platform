import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("CSV dışa aktarma", () => {
  it("ayraç, tırnak ve satır sonlarını kaçışlar; formül enjeksiyonunu etkisizleştirir", () => {
    const out = toCsv(["Ad", "Not"], [["Ayşe; Yılmaz", 'dedi "merhaba"'], ["=HYPERLINK(1)", null], ["-5", 3]]);
    expect(out.startsWith("\uFEFF")).toBe(true);
    expect(out).toContain('"Ayşe; Yılmaz";"dedi ""merhaba"""');
    expect(out).toContain("'=HYPERLINK(1);");
    expect(out).toContain("'-5;3");
  });
});
