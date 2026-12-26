import "server-only";
import { db } from "@/lib/db";
import { type Actor, isSystemAdmin } from "@/lib/authorization";
import { Prisma } from "@/generated/prisma/client";
import { heldSessionIds } from "@/modules/attendance/queries";
import { isBelowRequirement, summarizeAttendance } from "@/modules/attendance/rules";
import { requireEventOrganizer } from "@/modules/trainings/access";
import type { YearRange } from "./schemas";
import { countBy, countByDay, percent, topWithOther } from "./rules";

const APPLICATION_STATUS = { SUBMITTED: "Gönderildi", UNDER_REVIEW: "İncelemede", ACCEPTED: "Kabul", WAITLISTED: "Yedek", REJECTED: "Ret" } as const;
const CATEGORY = { PROGRAMMER: "Programcı", DESIGNER: "Tasarımcı" } as const;
const ADMISSION = { INVITED: "Davet edildi", CONFIRMED: "Katılımını onayladı", DECLINED: "Reddetti", EXPIRED: "Süresi doldu" } as const;
const sum = (rows: { amount: Prisma.Decimal }[]) => rows.reduce((a, r) => a.plus(r.amount), new Prisma.Decimal(0));

/** Etkinlik raporu: başvuru, kabul, eğitim/devam, hakediş, takım, teslim, jüri ve bütçe. Kişisel veri içermez (yalnızca toplamlar). */
export async function getEventReport(actor: Actor, eventId: string, now = new Date()) {
  await requireEventOrganizer(actor, eventId);
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId }, select: { id: true, name: true, year: true, publishStatus: true, settings: { select: { minAttendanceRate: true } } } });
  const [applications, admissions, trainings, held, participants, payments, teams, games, assignments, evaluations, votes, transactions] = await Promise.all([
    db.application.findMany({ where: { eventId }, select: { status: true, category: true, grade: true, studentNumber: true, createdAt: true, departmentName: true, faculty: { select: { name: true } } } }),
    db.admission.findMany({ where: { application: { eventId } }, select: { status: true } }),
    db.training.findMany({ where: { eventId, status: { not: "CANCELLED" } }, select: { startsAt: true, endsAt: true, status: true } }),
    heldSessionIds(eventId, now),
    db.eventMembership.findMany({ where: { eventId, role: "PARTICIPANT" }, select: { userId: true } }),
    db.instructorPayment.findMany({ where: { eventId, status: { not: "CANCELLED" } }, select: { status: true, amount: true } }),
    db.team.findMany({ where: { eventId }, select: { _count: { select: { members: { where: { leftAt: null } } } } } }),
    db.game.findMany({ where: { eventId }, select: { finalVersionId: true, publishStatus: true } }),
    db.juryAssignment.count({ where: { eventId, isActive: true } }),
    db.evaluation.count({ where: { assignment: { eventId, isActive: true }, status: "SUBMITTED" } }),
    db.publicVote.count({ where: { eventId } }),
    db.budgetTransaction.findMany({ where: { eventId, status: "ACTIVE" }, select: { amount: true, category: { select: { kind: true, name: true } } } }),
  ]);
  const studentNumbers = [...new Set(applications.map((a) => a.studentNumber))];
  const repeat = studentNumbers.length
    ? (await db.application.findMany({ where: { eventId: { not: eventId }, studentNumber: { in: studentNumbers }, event: { year: { lte: event.year } } }, distinct: ["studentNumber"], select: { studentNumber: true } })).length
    : 0;
  const attendance = held.length
    ? await db.attendance.findMany({ where: { sessionId: { in: held }, userId: { in: participants.map((p) => p.userId) } }, select: { userId: true, sessionId: true, status: true } })
    : [];
  const minRate = event.settings?.minAttendanceRate ?? 70;
  const summaries = participants.map((p) => summarizeAttendance(held, attendance.filter((a) => a.userId === p.userId)));
  const rates = summaries.map((s) => s.rate).filter((r): r is number => r !== null);
  const trainingMinutes = trainings.reduce((s, t) => s + Math.max(0, (t.endsAt.getTime() - t.startsAt.getTime()) / 60000), 0);
  const members = teams.reduce((s, t) => s + t._count.members, 0);
  const income = sum(transactions.filter((t) => t.category.kind === "INCOME"));
  const expense = sum(transactions.filter((t) => t.category.kind === "EXPENSE"));
  const instructorTotal = sum(payments);
  const accepted = applications.filter((a) => a.status === "ACCEPTED").length;

  return {
    event,
    applications: {
      total: applications.length,
      accepted,
      acceptanceRate: percent(accepted, applications.length),
      repeat,
      byDay: countByDay(applications.map((a) => a.createdAt)),
      byStatus: countBy(applications, (a) => APPLICATION_STATUS[a.status], Object.values(APPLICATION_STATUS)),
      byCategory: countBy(applications, (a) => CATEGORY[a.category], Object.values(CATEGORY)),
      byFaculty: topWithOther(countBy(applications, (a) => a.faculty.name), 6),
      byDepartment: topWithOther(countBy(applications, (a) => a.departmentName), 8),
      byGrade: countBy(applications, (a) => a.grade + ". sınıf", ["1. sınıf", "2. sınıf", "3. sınıf", "4. sınıf", "5. sınıf", "6. sınıf"]).filter((b, i) => i < 4 || b.value > 0),
    },
    admissions: { byStatus: countBy(admissions, (a) => ADMISSION[a.status], Object.values(ADMISSION)), confirmed: admissions.filter((a) => a.status === "CONFIRMED").length },
    training: {
      count: trainings.length,
      completed: trainings.filter((t) => t.status === "COMPLETED").length,
      hours: Math.round(trainingMinutes / 6) / 10,
      sessionsHeld: held.length,
      participants: participants.length,
      averageAttendance: rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null,
      belowRequirement: summaries.filter((s) => isBelowRequirement(s, minRate)).length,
      minRate,
    },
    payments: { pending: sum(payments.filter((p) => p.status !== "PAID")).toFixed(2), paid: sum(payments.filter((p) => p.status === "PAID")).toFixed(2) },
    teams: { count: teams.length, members, averageSize: teams.length ? Math.round((members / teams.length) * 10) / 10 : null },
    games: { submitted: games.filter((g) => g.finalVersionId).length, published: games.filter((g) => g.publishStatus === "APPROVED" && g.finalVersionId).length, notSubmitted: teams.length - games.filter((g) => g.finalVersionId).length },
    jury: { assignments, evaluations, completion: percent(evaluations, assignments), votes },
    budget: {
      income: income.toFixed(2), expense: expense.toFixed(2), instructor: instructorTotal.toFixed(2), balance: income.minus(expense).minus(instructorTotal).toFixed(2),
      expenseByCategory: Object.entries(transactions.filter((t) => t.category.kind === "EXPENSE").reduce<Record<string, Prisma.Decimal>>((acc, t) => ({ ...acc, [t.category.name]: (acc[t.category.name] ?? new Prisma.Decimal(0)).plus(t.amount) }), {}))
        .map(([label, v]) => ({ label, value: Number(v.toFixed(2)) })).sort((a, b) => b.value - a.value),
    },
  };
}
export type EventReport = Awaited<ReturnType<typeof getEventReport>>;

/** Rapor tablosu: metin olarak dışa aktarma ve PDF için tek kaynak. */
export function reportRows(r: EventReport): [string, string, string][] {
  const n = (v: number | null, suffix = "") => (v === null ? "—" : v.toLocaleString("tr-TR") + suffix);
  const tl = (v: string) => Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TL";
  return [
    ["Başvuru", "Toplam başvuru", n(r.applications.total)],
    ...r.applications.byStatus.map((b) => ["Başvuru", "Durum: " + b.label, n(b.value)] as [string, string, string]),
    ...r.applications.byCategory.map((b) => ["Başvuru", "Kategori: " + b.label, n(b.value)] as [string, string, string]),
    ...r.applications.byFaculty.map((b) => ["Öğrenci dağılımı", "Fakülte: " + b.label, n(b.value)] as [string, string, string]),
    ...r.applications.byDepartment.map((b) => ["Öğrenci dağılımı", "Bölüm: " + b.label, n(b.value)] as [string, string, string]),
    ...r.applications.byGrade.map((b) => ["Öğrenci dağılımı", "Sınıf: " + b.label, n(b.value)] as [string, string, string]),
    ["Başvuru", "Kabul oranı", n(r.applications.acceptanceRate, "%")],
    ["Başvuru", "Daha önce başvurmuş öğrenci", n(r.applications.repeat)],
    ...r.admissions.byStatus.map((b) => ["Kabul", b.label, n(b.value)] as [string, string, string]),
    ["Eğitim", "Eğitim sayısı (iptaller hariç)", n(r.training.count)],
    ["Eğitim", "Toplam eğitim saati", n(r.training.hours)],
    ["Eğitim", "Yapılan yoklama oturumu", n(r.training.sessionsHeld)],
    ["Devam", "Ortalama devam oranı", n(r.training.averageAttendance, "%")],
    ["Devam", `Devam şartının (%${r.training.minRate}) altında kalan`, n(r.training.belowRequirement)],
    ["Hakediş", "Ödenen", tl(r.payments.paid)],
    ["Hakediş", "Bekleyen", tl(r.payments.pending)],
    ["Takım", "Takım sayısı", n(r.teams.count)],
    ["Takım", "Ortalama takım büyüklüğü", n(r.teams.averageSize)],
    ["Teslim", "Teslim edilen oyun", n(r.games.submitted)],
    ["Teslim", "Teslim etmeyen takım", n(r.games.notSubmitted)],
    ["Teslim", "Yayındaki oyun", n(r.games.published)],
    ["Jüri", "Atama", n(r.jury.assignments)],
    ["Jüri", "Onaylanan değerlendirme", n(r.jury.evaluations)],
    ["Jüri", "Tamamlanma", n(r.jury.completion, "%")],
    ["Jüri", "Halk oyu", n(r.jury.votes)],
    ["Bütçe", "Gelir", tl(r.budget.income)],
    ["Bütçe", "Gider", tl(r.budget.expense)],
    ["Bütçe", "Eğitmen hakedişleri", tl(r.budget.instructor)],
    ["Bütçe", "Bakiye", tl(r.budget.balance)],
  ];
}

/** Yıllık karşılaştırma: kullanıcının yönetebildiği etkinlikler, yıla göre; istenirse yıl aralığıyla süzülür. */
export async function getYearlyComparison(actor: Actor, { from, to }: YearRange = {}) {
  const where: Prisma.EventWhereInput = isSystemAdmin(actor) ? {} : { memberships: { some: { userId: actor.id, role: "ORGANIZER" } } };
  const events = await db.event.findMany({
    where: { AND: [where, { publishStatus: { not: "DRAFT" } }, { year: { gte: from, lte: to } }] },
    orderBy: [{ year: "asc" }, { startsAt: "asc" }],
    select: {
      id: true, name: true, year: true,
      _count: { select: { applications: true, teams: true, memberships: { where: { role: "PARTICIPANT" } }, games: { where: { finalVersionId: { not: null } } } } },
      applications: { where: { status: "ACCEPTED" }, select: { id: true } },
      trainings: { where: { status: { not: "CANCELLED" } }, select: { startsAt: true, endsAt: true } },
      budgetTransactions: { where: { status: "ACTIVE", category: { kind: "EXPENSE" } }, select: { amount: true } },
    },
  });
  return events.map((e) => ({
    id: e.id, name: e.name, year: e.year,
    applications: e._count.applications, accepted: e.applications.length, participants: e._count.memberships, teams: e._count.teams, games: e._count.games,
    trainingHours: Math.round(e.trainings.reduce((s, t) => s + (t.endsAt.getTime() - t.startsAt.getTime()) / 60000, 0) / 6) / 10,
    expense: sum(e.budgetTransactions).toFixed(2),
  }));
}
