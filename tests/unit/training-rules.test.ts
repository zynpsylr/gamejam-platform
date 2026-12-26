import { describe, expect, it } from "vitest";
import { checkInStatus, isBelowRequirement, isQrOpen, summarizeAttendance } from "@/modules/attendance/rules";
import { effectiveRate, paymentAmount } from "@/modules/payments/calc";
import { Prisma } from "@/generated/prisma/client";

const at = (iso: string) => new Date(iso);

describe("yoklama kuralları", () => {
  it("eşik içinde zamanında, sonrasında geç sayar", () => {
    const start = at("2027-01-10T09:00:00Z");
    expect(checkInStatus(start, at("2027-01-10T08:50:00Z"), 15)).toBe("PRESENT");
    expect(checkInStatus(start, at("2027-01-10T09:15:00Z"), 15)).toBe("PRESENT");
    expect(checkInStatus(start, at("2027-01-10T09:15:01Z"), 15)).toBe("LATE");
  });
  it("süresi dolmuş veya kapalı QR kullanılamaz", () => {
    const now = at("2027-01-10T09:00:00Z");
    expect(isQrOpen({ qrTokenHash: "h", qrExpiresAt: at("2027-01-10T09:05:00Z") }, now)).toBe(true);
    expect(isQrOpen({ qrTokenHash: "h", qrExpiresAt: now }, now)).toBe(false);
    expect(isQrOpen({ qrTokenHash: null, qrExpiresAt: at("2027-01-10T09:05:00Z") }, now)).toBe(false);
  });
  it("devam oranında mazeretli oturumu paydadan çıkarır, kaydı olmayanı devamsız sayar", () => {
    const s = summarizeAttendance(["a", "b", "c", "d", "e"], [
      { sessionId: "a", status: "PRESENT" }, { sessionId: "b", status: "LATE" }, { sessionId: "c", status: "EXCUSED" }, { sessionId: "x", status: "PRESENT" },
    ]);
    expect(s).toEqual({ held: 5, present: 1, late: 1, excused: 1, absent: 2, rate: 50 });
    expect(isBelowRequirement(s, 70)).toBe(true);
    expect(isBelowRequirement(s, 50)).toBe(false);
  });
  it("gerçekleşmiş oturum yoksa oran ve uyarı yoktur", () => {
    const s = summarizeAttendance([], []);
    expect(s.rate).toBeNull();
    expect(isBelowRequirement(s, 70)).toBe(false);
  });
});

describe("hakediş hesabı", () => {
  it("dakika × saatlik ücreti kuruşa yuvarlar", () => {
    expect(paymentAmount(90, "750.00").toString()).toBe("1125");
    expect(paymentAmount(50, "333.33").toFixed(2)).toBe("277.78");
    expect(paymentAmount(0, "500").toString()).toBe("0");
  });
  it("eğitime özel tarifeyi önceler; onaydan sonra eklenen tarifeyi yok sayar", () => {
    const d = (v: string) => new Prisma.Decimal(v);
    const rates = [
      { trainingId: null, hourlyRate: d("500"), createdAt: at("2027-01-01T00:00:00Z") },
      { trainingId: null, hourlyRate: d("600"), createdAt: at("2027-01-05T00:00:00Z") },
      { trainingId: "t1", hourlyRate: d("900"), createdAt: at("2027-01-02T00:00:00Z") },
      { trainingId: null, hourlyRate: d("1000"), createdAt: at("2027-02-01T00:00:00Z") },
    ];
    expect(effectiveRate(rates, "t1", at("2027-01-10T00:00:00Z"))?.toString()).toBe("900");
    expect(effectiveRate(rates, "t2", at("2027-01-10T00:00:00Z"))?.toString()).toBe("600");
    expect(effectiveRate(rates, "t2", at("2026-12-01T00:00:00Z"))).toBeNull();
  });
});
