import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { addDefaultCategories, addTransaction, saveCategory, saveSponsor, voidTransaction } from "@/modules/sponsors/service";
import { getPublicSponsors, getSponsorsBudgetAdmin } from "@/modules/sponsors/queries";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));

async function setup() {
  const event = await createTestEvent({ publishStatus: "PUBLISHED" });
  const [organizer, other] = await Promise.all([createActor(), createActor()]);
  await db.eventMembership.create({ data: { eventId: event.id, userId: organizer.id, role: "ORGANIZER" } });
  return { event, organizer, other };
}
const sponsor = { name: "Piksel Yazılım", tier: "Ana sponsor", websiteUrl: "https://piksel.example", contribution: "BOTH", cashAmount: "15.000,50", inKindDescription: "10 adet ekran kartı", isPublic: true };

describe("sponsor ve bütçe", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("sponsor doğrulanır, aynı adla iki etkin sponsor olmaz; genel listede tutar yer almaz", async () => {
    const { event, organizer, other } = await setup();
    await expect(saveSponsor(other, event.id, null, sponsor)).rejects.toThrow(/bulunamadı/);
    await expect(saveSponsor(organizer, event.id, null, { ...sponsor, websiteUrl: "http://x.example" })).rejects.toThrow();
    await expect(saveSponsor(organizer, event.id, null, { ...sponsor, contribution: "CASH", cashAmount: "" })).rejects.toThrow();
    await saveSponsor(organizer, event.id, null, sponsor);
    await expect(saveSponsor(organizer, event.id, null, { ...sponsor, name: "piksel yazılım" })).rejects.toThrow(/aynı adla/);
    const saved = await db.sponsor.findFirstOrThrow({ where: { eventId: event.id } });
    expect(saved.cashAmount?.toFixed(2)).toBe("15000.50");
    const pub = await getPublicSponsors(event.id);
    expect(pub).toEqual([{ id: saved.id, name: "Piksel Yazılım", tier: "Ana sponsor", websiteUrl: "https://piksel.example", logoKey: null }]);
    await saveSponsor(organizer, event.id, saved.id, { ...sponsor, contribution: "IN_KIND", isPublic: false, version: 0 });
    expect(await getPublicSponsors(event.id)).toEqual([]);
    expect((await db.sponsor.findUniqueOrThrow({ where: { id: saved.id } })).cashAmount).toBeNull();
    await expect(saveSponsor(organizer, event.id, saved.id, { ...sponsor, version: 0 })).rejects.toThrow(/başka biri/);
  });

  it("gelir/gider Decimal ile toplanır, iptal edilen kayıt düşer, eğitmen hakedişleri ayrı satırda; arşivde değişiklik yok", async () => {
    const { event, organizer, other } = await setup();
    await addDefaultCategories(organizer, event.id);
    await expect(addDefaultCategories(organizer, event.id)).rejects.toThrow(/zaten/);
    const cats = await db.budgetCategory.findMany({ where: { eventId: event.id } });
    const income = cats.find((c) => c.name === "Sponsor desteği")!;
    const food = cats.find((c) => c.name === "Yemek ve ikram")!;
    await saveCategory(organizer, event.id, food.id, { name: food.name, kind: "EXPENSE", plannedAmount: "1000", version: 0 });
    await saveSponsor(organizer, event.id, null, sponsor);
    const s = await db.sponsor.findFirstOrThrow({ where: { eventId: event.id } });
    await addTransaction(organizer, event.id, { categoryId: income.id, sponsorId: s.id, amount: "0,10", occurredAt: "2026-12-01", description: "İlk taksit" });
    await addTransaction(organizer, event.id, { categoryId: income.id, amount: "0.20", occurredAt: "2026-12-02", description: "İkinci taksit" });
    await expect(addTransaction(organizer, event.id, { categoryId: food.id, sponsorId: s.id, amount: "5", occurredAt: "2026-12-02", description: "Yemek" })).rejects.toThrow(/gelir/);
    await expect(addTransaction(organizer, event.id, { categoryId: food.id, amount: "0", occurredAt: "2026-12-02", description: "Yemek" })).rejects.toThrow();
    await expect(addTransaction(other, event.id, { categoryId: food.id, amount: "5", occurredAt: "2026-12-02", description: "Yemek" })).rejects.toThrow(/bulunamadı/);
    const meal = await addTransaction(organizer, event.id, { categoryId: food.id, amount: "1.234,56", occurredAt: "2026-12-03", description: "Pizza" });
    await addTransaction(organizer, event.id, { categoryId: food.id, amount: "100", occurredAt: "2026-12-03", description: "Hatalı kayıt" });
    const wrong = await db.budgetTransaction.findFirstOrThrow({ where: { description: "Hatalı kayıt" } });
    await voidTransaction(organizer, wrong.id, { reason: "Mükerrer girildi" });
    await expect(voidTransaction(organizer, wrong.id, { reason: "Mükerrer girildi" })).rejects.toThrow(/zaten/);
    await expect(saveCategory(organizer, event.id, food.id, { name: food.name, kind: "INCOME", plannedAmount: "0", version: 1 })).rejects.toThrow(/türü/);

    const instructor = await createActor();
    const training = await db.training.create({ data: { eventId: event.id, title: "Unity", startsAt: new Date(), endsAt: new Date(Date.now() + 3_600_000) } });
    const approval = await db.trainingDurationApproval.create({ data: { trainingId: training.id, instructorId: instructor.id, reportedMinutes: 60, status: "APPROVED", approvedMinutes: 60 } });
    await db.instructorPayment.createMany({ data: [
      { eventId: event.id, userId: instructor.id, trainingId: training.id, approvalId: approval.id, minutes: 60, hourlyRate: "500", amount: "500", status: "PAID", paidAt: new Date() },
      { eventId: event.id, userId: instructor.id, trainingId: training.id, approvalId: approval.id, minutes: 30, hourlyRate: "500", amount: "250", status: "CANCELLED" },
    ] });

    const { summary, categories } = await getSponsorsBudgetAdmin(organizer, event.id);
    expect(summary.income).toBe("0.30");
    expect(summary.expense).toBe("1234.56");
    expect(summary.instructorPaid).toBe("500.00");
    expect(summary.balance).toBe("-1734.26");
    expect(summary.sponsorPledged).toBe("15000.50");
    expect(summary.sponsorReceived).toBe("0.10");
    expect(categories.find((c) => c.id === food.id)?.actual).toBe("1234.56");
    expect(meal.amount.toFixed(2)).toBe("1234.56");
    expect(await db.auditLog.count({ where: { action: "budget.transaction_voided" } })).toBe(1);

    await db.event.update({ where: { id: event.id }, data: { publishStatus: "ARCHIVED" } });
    await expect(addTransaction(organizer, event.id, { categoryId: food.id, amount: "5", occurredAt: "2026-12-04", description: "Geç kayıt" })).rejects.toThrow(/Arşiv/);
  });
});
