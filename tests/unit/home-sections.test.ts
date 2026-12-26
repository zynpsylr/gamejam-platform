import { describe, expect, it } from "vitest";
import { HOME_SECTIONS, resolveHomeSections } from "@/config/home-sections";
import { eventThemeSchema } from "@/modules/events/schemas";

describe("ana sayfa düzeni", () => {
  it("kayıtlı sıra ve gizleme korunur; tanınmayan ve tekrarlı değerler atılır; boşsa varsayılan", () => {
    expect(resolveHomeSections(["FAQ", "ABOUT", "FAQ", "ESKI"])).toEqual(["FAQ", "ABOUT"]);
    expect(resolveHomeSections([])).toEqual([...HOME_SECTIONS]);
    expect(resolveHomeSections(null)).toEqual([...HOME_SECTIONS]);
  });
  it("form boş, tekrarlı veya bilinmeyen bölümü reddeder", () => {
    const field = eventThemeSchema.shape.homeSections;
    expect(field.safeParse(["GAMES", "ABOUT"]).success).toBe(true);
    for (const value of [[], ["GAMES", "GAMES"], ["SCRIPT"]]) expect(field.safeParse(value).success).toBe(false);
  });
});
