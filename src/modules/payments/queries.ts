import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { Prisma } from "@/generated/prisma/client";
import type { PaymentStatus } from "@/generated/prisma/enums";

/** Durum bazında toplam tutar (Decimal ile; kayan nokta kullanılmaz). */
function totals(payments: { status: PaymentStatus; amount: Prisma.Decimal }[]) {
  const sum = (...statuses: PaymentStatus[]) => payments.filter((p) => statuses.includes(p.status)).reduce((acc, p) => acc.plus(p.amount), new Prisma.Decimal(0)).toFixed(2);
  return { pending: sum("PENDING"), approved: sum("APPROVED"), paid: sum("PAID"), unpaid: sum("PENDING", "APPROVED") };
}

const PERSON = { select: { id: true, name: true } } as const;

/** Yönetim: etkinliğin tarifeleri, süre bildirimleri ve hakedişleri (yalnızca organizatör). */
export async function getEventPayments(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true, name: true, publishStatus: true } });
  if (!event) throw new NotFoundError();
  const [instructors, trainings, rates, approvals, payments] = await Promise.all([
    db.eventMembership.findMany({ where: { eventId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] } }, distinct: ["userId"], orderBy: { user: { name: "asc" } }, select: { user: PERSON } }),
    db.training.findMany({ where: { eventId }, orderBy: { startsAt: "asc" }, select: { id: true, title: true, startsAt: true } }),
    db.instructorRate.findMany({ where: { eventId }, orderBy: { createdAt: "desc" }, select: { id: true, hourlyRate: true, createdAt: true, user: PERSON, training: { select: { id: true, title: true } } } }),
    db.trainingDurationApproval.findMany({ where: { training: { eventId } }, orderBy: [{ status: "asc" }, { reportedAt: "desc" }], select: { id: true, reportedMinutes: true, instructorNote: true, reportedAt: true, status: true, approvedMinutes: true, reviewNote: true, instructor: PERSON, training: { select: { id: true, title: true, startsAt: true, endsAt: true } } } }),
    db.instructorPayment.findMany({ where: { eventId }, orderBy: { createdAt: "desc" }, select: { id: true, minutes: true, hourlyRate: true, amount: true, status: true, paidAt: true, note: true, createdAt: true, user: PERSON, training: { select: { title: true, startsAt: true } } } }),
  ]);
  // Kişi bazlı toplam süre/hakediş ve etkinlik toplam eğitim maliyeti (iptal edilenler hariç).
  const people = new Map<string, { id: string; name: string; minutes: number; amount: Prisma.Decimal }>();
  let cost = new Prisma.Decimal(0);
  for (const p of payments) {
    if (p.status === "CANCELLED") continue;
    const row = people.get(p.user.id) ?? { id: p.user.id, name: p.user.name, minutes: 0, amount: new Prisma.Decimal(0) };
    row.minutes += p.minutes;
    row.amount = row.amount.plus(p.amount);
    people.set(p.user.id, row);
    cost = cost.plus(p.amount);
  }
  const byInstructor = [...people.values()].sort((a, b) => a.name.localeCompare(b.name, "tr")).map((r) => ({ ...r, amount: r.amount.toFixed(2) }));
  return { event, instructors: instructors.map((i) => i.user), trainings, rates, approvals, payments, totals: { ...totals(payments), cost: cost.toFixed(2) }, byInstructor };
}

/** Panel: eğitmenin yalnızca kendi süre bildirimleri ve hakedişleri. Başkasının ücreti hiçbir sorguda dönmez. */
export async function getMyPayments(actor: Actor) {
  const [approvals, payments] = await Promise.all([
    db.trainingDurationApproval.findMany({ where: { instructorId: actor.id }, orderBy: { reportedAt: "desc" }, select: { id: true, reportedMinutes: true, status: true, approvedMinutes: true, reviewNote: true, training: { select: { id: true, title: true, startsAt: true, event: { select: { name: true } } } } } }),
    db.instructorPayment.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, select: { id: true, minutes: true, hourlyRate: true, amount: true, status: true, paidAt: true, training: { select: { title: true, startsAt: true, event: { select: { name: true } } } } } }),
  ]);
  return { approvals, payments, totals: totals(payments) };
}

/** CSV dışa aktarma için satırlar (organizatör). */
export async function exportEventPayments(actor: Actor, eventId: string) {
  const { event, payments } = await getEventPayments(actor, eventId);
  return { event, payments };
}
