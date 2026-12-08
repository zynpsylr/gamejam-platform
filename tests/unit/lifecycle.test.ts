import { describe, expect, it } from "vitest";
import { canChangePhase, canChangePublishStatus, validateEventDates, type EventDates } from "@/modules/events/lifecycle";

const d = (iso: string) => new Date(iso);
const validDates: EventDates = {
  applicationOpensAt: d("2027-03-01T07:00:00Z"),
  applicationClosesAt: d("2027-03-20T20:59:00Z"),
  startsAt: d("2027-04-01T06:00:00Z"),
  endsAt: d("2027-04-15T15:00:00Z"),
};
const empty: EventDates = { applicationOpensAt: null, applicationClosesAt: null, startsAt: null, endsAt: null };

describe("validateEventDates", () => {
  it("tutarlı tarihlerde hata vermez", () => {
    expect(validateEventDates(validDates)).toEqual({});
    expect(validateEventDates(empty)).toEqual({});
  });

  it("başvuru kapanışı açılıştan önce olamaz", () => {
    expect(validateEventDates({ ...validDates, applicationClosesAt: d("2027-02-01T00:00:00Z") })).toHaveProperty("applicationClosesAt");
  });

  it("etkinlik başvurular kapanmadan başlayamaz", () => {
    expect(validateEventDates({ ...validDates, startsAt: d("2027-03-10T00:00:00Z") })).toHaveProperty("startsAt");
  });

  it("bitiş başlangıçtan önce olamaz", () => {
    expect(validateEventDates({ ...validDates, endsAt: d("2027-03-31T00:00:00Z") })).toHaveProperty("endsAt");
  });
});

describe("canChangePublishStatus", () => {
  const ctx = { isSystemAdmin: false, phase: "PRE_APPLICATION" as const, dates: validDates };

  it("tarihleri eksik taslak yayınlanamaz", () => {
    expect(canChangePublishStatus("DRAFT", "PUBLISHED", { ...ctx, dates: { ...validDates, endsAt: null } }).ok).toBe(false);
  });

  it("tarihleri tam taslak yayınlanabilir", () => {
    expect(canChangePublishStatus("DRAFT", "PUBLISHED", ctx).ok).toBe(true);
  });

  it("başvuru aşamasındaki etkinlik taslağa alınamaz", () => {
    expect(canChangePublishStatus("PUBLISHED", "DRAFT", { ...ctx, phase: "APPLICATION" }).ok).toBe(false);
  });

  it("tamamlanmamış etkinlik arşivlenemez, tamamlanmış arşivlenebilir", () => {
    expect(canChangePublishStatus("PUBLISHED", "ARCHIVED", { ...ctx, phase: "RESULTS" }).ok).toBe(false);
    expect(canChangePublishStatus("PUBLISHED", "ARCHIVED", { ...ctx, phase: "COMPLETED" }).ok).toBe(true);
  });

  it("taslak doğrudan arşivlenemez", () => {
    expect(canChangePublishStatus("DRAFT", "ARCHIVED", { ...ctx, phase: "COMPLETED" }).ok).toBe(false);
  });

  it("arşivden çıkarma yalnızca sistem yöneticisine açık", () => {
    expect(canChangePublishStatus("ARCHIVED", "PUBLISHED", ctx).ok).toBe(false);
    expect(canChangePublishStatus("ARCHIVED", "PUBLISHED", { ...ctx, isSystemAdmin: true }).ok).toBe(true);
  });
});

describe("canChangePhase", () => {
  const base = { isSystemAdmin: false, publishStatus: "PUBLISHED" as const, dates: validDates, now: d("2027-03-05T10:00:00Z") };

  it("başvuru açılışından sonra başvuru aşamasına geçilir", () => {
    expect(canChangePhase("PRE_APPLICATION", "APPLICATION", base).ok).toBe(true);
  });

  it("başvuru açılış tarihinden önce başvuru aşamasına geçilemez", () => {
    expect(canChangePhase("PRE_APPLICATION", "APPLICATION", { ...base, now: d("2027-02-01T00:00:00Z") }).ok).toBe(false);
  });

  it("yayında olmayan etkinlik ilerletilemez", () => {
    expect(canChangePhase("PRE_APPLICATION", "APPLICATION", { ...base, publishStatus: "DRAFT" }).ok).toBe(false);
  });

  it("aşama atlanamaz", () => {
    const result = canChangePhase("PRE_APPLICATION", "CANDIDATE_REVIEW", { ...base, now: d("2027-03-25T00:00:00Z") });
    expect(result).toEqual({ ok: false, reason: expect.stringContaining("atlanamaz") });
  });

  it("başvurular kapanmadan aday değerlendirmeye geçilemez", () => {
    expect(canChangePhase("APPLICATION", "CANDIDATE_REVIEW", base).ok).toBe(false);
    expect(canChangePhase("APPLICATION", "CANDIDATE_REVIEW", { ...base, now: d("2027-03-21T00:00:00Z") }).ok).toBe(true);
  });

  it("geri alma yalnızca sistem yöneticisine açık ve tek adım", () => {
    expect(canChangePhase("APPLICATION", "PRE_APPLICATION", base).ok).toBe(false);
    expect(canChangePhase("APPLICATION", "PRE_APPLICATION", { ...base, isSystemAdmin: true }).ok).toBe(true);
    expect(canChangePhase("TRAINING", "APPLICATION", { ...base, isSystemAdmin: true }).ok).toBe(false);
  });

  it("arşivlenmiş etkinliğin aşaması değişmez", () => {
    expect(canChangePhase("RESULTS", "COMPLETED", { ...base, publishStatus: "ARCHIVED", isSystemAdmin: true }).ok).toBe(false);
  });
});
