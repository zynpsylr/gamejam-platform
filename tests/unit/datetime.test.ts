import { describe, expect, it } from "vitest";
import { parseLocalDateTime, toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime, slugify } from "@/utils/format";

describe("Türkiye saati dönüşümleri", () => {
  it("datetime-local girdisini Europe/Istanbul (UTC+3) olarak UTC'ye çevirir", () => {
    expect(parseLocalDateTime("2027-07-01T09:30")?.toISOString()).toBe("2027-07-01T06:30:00.000Z");
    expect(parseLocalDateTime("2027-01-01T00:00")?.toISOString()).toBe("2026-12-31T21:00:00.000Z");
  });

  it("geçersiz girdide null döner", () => {
    expect(parseLocalDateTime("01.07.2027 09:30")).toBeNull();
    expect(parseLocalDateTime("")).toBeNull();
  });

  it("UTC tarihi forma Türkiye saatiyle geri yazar", () => {
    expect(toLocalDateTimeInput(new Date("2027-07-01T06:30:00Z"))).toBe("2027-07-01T09:30");
    expect(toLocalDateTimeInput(null)).toBe("");
  });

  it("tarih Türkçe ve Türkiye saatiyle biçimlenir", () => {
    expect(formatDateTime(new Date("2027-07-01T06:30:00Z"))).toBe("1 Temmuz 2027 09:30");
  });
});

describe("slugify", () => {
  it("Türkçe karakterleri sadeleştirir", () => {
    expect(slugify("Oyun Geliştirme Kampı 2027 — Çağış Şubesi")).toBe("oyun-gelistirme-kampi-2027-cagis-subesi");
    expect(slugify("İĞÜŞÖÇ ığüşöç")).toBe("igusoc-igusoc");
  });
});
