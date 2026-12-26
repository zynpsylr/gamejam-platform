import { describe, expect, it } from "vitest";
import { buildEventThemeVars } from "@/modules/events/theme";
import { eventThemeSchema } from "@/modules/events/schemas";
import { contrastRatio } from "@/utils/color";

const base = {
  primaryColor: "#12DDE3",
  secondaryColor: "#0957B8",
  accentColor: "#A3F34B",
  backgroundColor: "#07152F",
  surfaceColor: "#0C2850",
  textColor: "#F4F8FF",
  displayFont: "PIXELIFY_SANS" as const,
  mascotImageUrl: "",
  logoUrl: "",
  coverImageUrl: "",
  homeSections: ["ABOUT" as const],
};

describe("renk kontrastı", () => {
  it("WCAG kontrast oranını hesaplar", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });
});

describe("etkinlik teması değişkenleri", () => {
  it("tema renklerini kapsam değişkenlerine çevirir ve dolgu üzerindeki metni kontrasta göre seçer", () => {
    const vars = buildEventThemeVars(base);
    expect(vars["--primary"]).toBe("#12DDE3");
    expect(vars["--stage"]).toBe("#07152F");
    expect(vars["--primary-foreground"]).toBe("#07152F"); // açık cyan üzerinde koyu metin
    const dark = buildEventThemeVars({ ...base, primaryColor: "#3A1C71" });
    expect(dark["--primary-foreground"]).toBe("#F4F8FF"); // koyu mor üzerinde açık metin
  });
  it("font seçimini izinli font değişkenine çevirir; tema yoksa 2026 paleti kullanılır", () => {
    expect(buildEventThemeVars({ ...base, displayFont: "JERSEY_10" })["--font-pixel"]).toBe("var(--font-jersey)");
    expect(buildEventThemeVars(null)["--accent"]).toBe("#A3F34B");
  });
});

describe("tema doğrulaması", () => {
  it("varsayılan palet geçerlidir", () => {
    expect(eventThemeSchema.safeParse(base).success).toBe(true);
  });
  it("metin/zemin kontrastı 4.5:1'in altındaysa kaydedilmez", () => {
    const result = eventThemeSchema.safeParse({ ...base, textColor: "#203050" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["backgroundColor"]));
  });
  it("maskot görseli yalnızca https olabilir, font izinli listeden olmalı", () => {
    expect(eventThemeSchema.safeParse({ ...base, mascotImageUrl: "http://ornek.test/dino.png" }).success).toBe(false);
    expect(eventThemeSchema.safeParse({ ...base, displayFont: "COMIC_SANS" }).success).toBe(false);
  });
});
