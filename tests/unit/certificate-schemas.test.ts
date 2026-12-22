import { describe, expect, it } from "vitest";
import { fillTemplate, templateSchema, verifyLookupSchema } from "@/modules/certificates/schemas";

describe("sertifika şablonları", () => {
  it("yer tutucuları doldurur, bilinmeyenleri reddeder", () => {
    expect(fillTemplate("{{ad}} · {{ etkinlik }} · {{odul}}", { ad: "Ada", etkinlik: "Kamp", rol: "", odul: "Birincilik", tarih: "" })).toBe("Ada · Kamp · Birincilik");
    expect(templateSchema.safeParse({ name: "Ad", kind: "AWARD", title: "Başarı", body: "{{ad}} {{sifre}} kazandı" }).success).toBe(false);
    expect(templateSchema.safeParse({ name: "Ad", kind: "AWARD", title: "Başarı", body: "{{ad}} {{odul}} kazandı" }).success).toBe(true);
  });
  it("doğrulama girdisi yalnızca belge numarası veya 20 karakterlik kod kabul eder", () => {
    expect(verifyLookupSchema.parse({ code: " baun-2026-000012 " }).code).toBe("BAUN-2026-000012");
    expect(verifyLookupSchema.safeParse({ code: "ABCDEFGHIJKLMNOPQRS2" }).success).toBe(true);
    expect(verifyLookupSchema.safeParse({ code: "ABC'; DROP" }).success).toBe(false);
    expect(verifyLookupSchema.safeParse({ code: "ABCDEFGHIJKLMNOPQRS1" }).success).toBe(false);
  });
});
