import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { getEventReport, getYearlyComparison, reportRows } from "@/modules/reports/queries";
import { yearRangeSchema } from "@/modules/reports/schemas";
import { renderReportPdf } from "@/modules/reports/pdf";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));

describe("raporlar", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("etkinlik raporu toplamları doğru hesaplar, yalnızca organizatöre açıktır; yıllık karşılaştırma yetkiye göre süzülür", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED", year: 2026 });
    const other = await createTestEvent({ publishStatus: "PUBLISHED", year: 2025 });
    const [organizer, stranger, admin] = await Promise.all([createActor(), createActor(), createActor({ globalRoles: ["SYSTEM_ADMIN"] })]);
    await db.eventMembership.create({ data: { eventId: event.id, userId: organizer.id, role: "ORGANIZER" } });
    const faculty = await db.faculty.create({ data: { name: "Mühendislik Fakültesi Test" } });
    const app = (eventId: string, n: string, status: "ACCEPTED" | "REJECTED" | "SUBMITTED", category: "PROGRAMMER" | "DESIGNER") => ({
      eventId, email: n + "@ogr.test", emailVerifiedAt: new Date(), fullName: "Öğrenci " + n, studentNumber: n, phone: "5550000000", facultyId: faculty.id, departmentName: "Bilgisayar", grade: 2, gpa: "3.10", category, status,
    });
    await db.application.createMany({ data: [app(event.id, "1001", "ACCEPTED", "PROGRAMMER"), app(event.id, "1002", "REJECTED", "DESIGNER"), app(event.id, "1003", "SUBMITTED", "PROGRAMMER"), app(other.id, "1001", "ACCEPTED", "PROGRAMMER")] });
    const category = await db.budgetCategory.create({ data: { eventId: event.id, name: "Ödüller", kind: "EXPENSE" } });
    await db.budgetTransaction.create({ data: { eventId: event.id, categoryId: category.id, amount: "100.10", occurredAt: new Date(), description: "Kupa", createdById: organizer.id } });

    await expect(getEventReport(stranger, event.id)).rejects.toThrow(/bulunamadı/);
    const r = await getEventReport(organizer, event.id);
    expect(r.applications.total).toBe(3);
    expect(r.applications.acceptanceRate).toBe(33);
    expect(r.applications.repeat).toBe(1);
    expect(r.applications.byCategory).toEqual([{ label: "Programcı", value: 2 }, { label: "Tasarımcı", value: 1 }]);
    expect(r.applications.byDepartment).toEqual([{ label: "Bilgisayar", value: 3 }]);
    expect(reportRows(r)).toContainEqual(["Öğrenci dağılımı", "Bölüm: Bilgisayar", "3"]);
    expect(r.budget.expense).toBe("100.10");
    expect(r.budget.expenseByCategory).toEqual([{ label: "Ödüller", value: 100.1 }]);
    expect(JSON.stringify(r)).not.toContain("Öğrenci");
    expect(reportRows(r).find(([, l]) => l === "Gider")?.[2]).toBe("100,10 TL");
    expect(Buffer.from(await renderReportPdf(r)).subarray(0, 5).toString()).toBe("%PDF-");

    expect((await getYearlyComparison(organizer)).map((y) => y.id)).toEqual([event.id]);
    expect((await getYearlyComparison(admin)).map((y) => y.year)).toEqual([2025, 2026]);
    expect(await getYearlyComparison(stranger)).toEqual([]);
    expect((await getYearlyComparison(admin, yearRangeSchema.parse({ from: "2026", to: "" }))).map((y) => y.year)).toEqual([2026]);
    expect((await getYearlyComparison(admin, yearRangeSchema.parse({ from: "bozuk", to: "2025" }))).map((y) => y.year)).toEqual([2025]);
  });
});
