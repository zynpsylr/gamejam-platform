import { describe, expect, it } from "vitest";
import { money, normalizeMoney } from "@/modules/sponsors/schemas";

describe("tutar girişi", () => {
  it("Türkçe ve noktalı biçimleri ondalık noktalı metne çevirir", () => {
    expect(normalizeMoney("1.250,50")).toBe("1250.50");
    expect(normalizeMoney("4.500")).toBe("4500");
    expect(normalizeMoney("12.345.678")).toBe("12345678");
    expect(normalizeMoney("1250.5")).toBe("1250.5");
    expect(normalizeMoney("900,5")).toBe("900.5");
    expect(normalizeMoney("15 000")).toBe("15000");
  });
  it("geçersiz tutarları reddeder", () => {
    for (const bad of ["-5", "1,234,5", "abc", "1.2345", "1e5", ""]) expect(money().safeParse(bad).success).toBe(false);
    expect(money().parse("0,10")).toBe("0.10");
  });
});
