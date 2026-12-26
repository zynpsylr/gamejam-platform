import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { type Actor, requireEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { loadApplicationAccess, publicApplicationEvent } from "./access";
import { env } from "@/lib/env";
import type { ApplicationListFilter } from "./schemas";

const APPLICATION_PAGE_SIZE = 20;

/**
 * Ad, öğrenci numarası ve e-postada arar. Veritabanının büyük/küçük harf eşlemesi Türkçe İ/ı harflerini bilmediği için
 * i harfinin dört yazımı da aynı sayılır ("ismail", "İSMAİL" ve "Ismail" aynı kişiyi bulur).
 */
async function searchApplicationIds(eventId: string, q: string) {
  const needle = q.replace(/[İIı]/g, "i").toLocaleLowerCase("tr-TR");
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM applications
    WHERE "eventId" = ${eventId}::uuid
      AND position(${needle} in lower(translate("fullName" || ' ' || "studentNumber" || ' ' || email, 'İIı', 'iii'))) > 0`;
  return rows.map(r => r.id);
}

export async function getApplicationPage(slug: string, sessionToken?: string) {
  const event = await publicApplicationEvent(slug);
  const access = await loadApplicationAccess(event.id, sessionToken);
  const [faculties, application] = await Promise.all([
    db.faculty.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, departments: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } } }),
    access ? db.application.findUnique({ where: { eventId_email: { eventId: event.id, email: access.email } }, include: { files: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, originalName: true, size: true } }, answers: { select: { field: { select: { key: true } }, value: true } }, admission: { select: { status: true, responseDeadline: true, respondedAt: true } } } }) : null,
  ]);
  return { event, access: access ? { email: access.email } : null, faculties, application, developmentMail: env().APP_ENV !== "production" && !env().SMTP_HOST };
}
export async function getApplicationAdminPage(actor: Actor, eventId: string, filter: Partial<ApplicationListFilter> = {}) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const event = await db.event.findUnique({ where: { id: eventId }, include: { applicationSettings: true, applicationFields: { orderBy: [{ sortOrder: "asc" }, { key: "asc" }] } } });
  if (!event) throw new NotFoundError();
  const page = filter.page ?? 1;
  const where: Prisma.ApplicationWhereInput = { AND: [{ eventId, category: filter.category, studentStatus: filter.student, status: filter.status, facultyId: filter.faculty }, filter.q ? { id: { in: await searchApplicationIds(eventId, filter.q) } } : {}] };
  const [rows, total, allCount, faculties] = await Promise.all([
    db.application.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * APPLICATION_PAGE_SIZE, take: APPLICATION_PAGE_SIZE, select: { id: true, fullName: true, studentNumber: true, category: true, studentStatus: true, status: true, createdAt: true, faculty: { select: { name: true } } } }),
    db.application.count({ where }),
    db.application.count({ where: { eventId } }),
    db.faculty.findMany({ orderBy: { name: "asc" }, include: { departments: { orderBy: { name: "asc" } } } }),
  ]);
  return { event, rows, total, allCount, faculties, page, pageCount: Math.max(1, Math.ceil(total / APPLICATION_PAGE_SIZE)) };
}
export async function getManageableApplication(actor: Actor, eventId: string, applicationId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const application = await db.application.findFirst({ where: { id: applicationId, eventId }, include: { event: true, faculty: true, files: { orderBy: { createdAt: "desc" }, select: { id: true, originalName: true, size: true, createdAt: true } }, answers: { select: { labelSnapshot: true, value: true } } } });
  if (!application) throw new NotFoundError();
  return application;
}
