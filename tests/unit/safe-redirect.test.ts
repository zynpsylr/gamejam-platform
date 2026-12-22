import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/utils/safe-redirect";

describe("güvenli yönlendirme", () => {
  it("uygulama içi yolları kabul eder", () => {
    expect(safeNextPath("/games/abc?x=1")).toBe("/games/abc?x=1");
  });
  it("başka siteye çıkan veya bozuk değerleri reddeder", () => {
    for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\\/evil", "javascript:alert(1)", "/a\nb"]) expect(safeNextPath(bad)).toBe("/dashboard");
  });
});
