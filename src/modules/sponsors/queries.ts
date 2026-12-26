import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { readImage } from "@/lib/storage";
import { Prisma } from "@/generated/prisma/client";
import { requireEventOrganizer } from "@/modules/trainings/access";

const ZERO = () => new Prisma.Decimal(0);
const sum = (rows: { amount: Prisma.Decimal }[]) => rows.reduce((acc, r) => acc.plus(r.amount), ZERO());

/** Bütçe özeti: kategori bazında plan/gerçekleşen, eğitmen hakedişleri (iptaller hariç) ayrı satır. Tutarlar Decimal ile toplanır. */
export async function getSponsorsBudgetAdmin(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const [event, sponsors, categories, transactions, payments] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true } }),
    db.sponsor.findMany({ where: { eventId }, orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }] }),
    db.budgetCategory.findMany({ where: { eventId }, orderBy: [{ kind: "asc" }, { isActive: "desc" }, { sortOrder: "asc" }] }),
    db.budgetTransaction.findMany({ where: { eventId }, orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }], include: { category: { select: { name: true, kind: true } }, sponsor: { select: { name: true } }, createdBy: { select: { name: true } } } }),
    db.instructorPayment.findMany({ where: { eventId, status: { in: ["PENDING", "PAID"] } }, select: { amount: true, status: true } }),
  ]);
  const active = transactions.filter((t) => t.status === "ACTIVE");
  const byCategory = categories.map((c) => ({ ...c, actual: sum(active.filter((t) => t.categoryId === c.id)).toFixed(2) }));
  const income = sum(active.filter((t) => t.category.kind === "INCOME"));
  const expense = sum(active.filter((t) => t.category.kind === "EXPENSE"));
  const instructor = { pending: sum(payments.filter((p) => p.status === "PENDING")).toFixed(2), paid: sum(payments.filter((p) => p.status === "PAID")).toFixed(2), total: sum(payments) };
  const sponsorCash = sponsors.filter((s) => s.isActive && s.cashAmount).reduce((acc, s) => acc.plus(s.cashAmount!), ZERO());
  const sponsorReceived = sum(active.filter((t) => t.sponsorId));
  return {
    event, sponsors, categories: byCategory, transactions,
    summary: {
      income: income.toFixed(2), expense: expense.toFixed(2), instructorPending: instructor.pending, instructorPaid: instructor.paid,
      balance: income.minus(expense).minus(instructor.total).toFixed(2),
      plannedIncome: categories.filter((c) => c.isActive && c.kind === "INCOME").reduce((a, c) => a.plus(c.plannedAmount), ZERO()).toFixed(2),
      plannedExpense: categories.filter((c) => c.isActive && c.kind === "EXPENSE").reduce((a, c) => a.plus(c.plannedAmount), ZERO()).toFixed(2),
      sponsorPledged: sponsorCash.toFixed(2), sponsorReceived: sponsorReceived.toFixed(2),
    },
  };
}

/** Genel sitede gösterilen sponsorlar: etkin + herkese açık; yalnızca yayındaki/arşivlenmiş etkinliklerde. Tutar bilgisi gösterilmez. */
export async function getPublicSponsors(eventId: string) {
  return db.sponsor.findMany({
    where: { eventId, isActive: true, isPublic: true, event: { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, tier: true, websiteUrl: true, logoKey: true },
  });
}

export async function getSponsorLogo(sponsorId: string, key: string) {
  const sponsor = await db.sponsor.findFirst({ where: { id: sponsorId, logoKey: key, isActive: true, isPublic: true, event: { publishStatus: { in: ["PUBLISHED", "ARCHIVED"] } } }, select: { logoKey: true } });
  if (!sponsor?.logoKey) throw new NotFoundError();
  return readImage(sponsor.logoKey);
}
