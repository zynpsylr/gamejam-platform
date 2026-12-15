import "server-only";
import { db } from "@/lib/db";
import { type Actor, requireEventRole } from "@/lib/authorization";
import { NotFoundError } from "@/lib/errors";
import { loadApplicationAccess, publicApplicationEvent } from "./access";
import { env } from "@/lib/env";

export async function getApplicationPage(slug: string, sessionToken?: string) {
  const event = await publicApplicationEvent(slug);
  const access = await loadApplicationAccess(event.id, sessionToken);
  const [faculties, application] = await Promise.all([
    db.faculty.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, departments: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } } }),
    access ? db.application.findUnique({ where: { eventId_email: { eventId: event.id, email: access.email } }, include: { files: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, originalName: true, size: true } }, answers: { select: { field: { select: { key: true } }, value: true } }, admission: { select: { status: true, responseDeadline: true, respondedAt: true } } } }) : null,
  ]);
  return { event, access: access ? { email: access.email } : null, faculties, application, developmentMail: env().APP_ENV !== "production" && !env().SMTP_HOST };
}
export async function getApplicationAdminPage(actor: Actor, eventId: string, page = 1) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const event = await db.event.findUnique({ where: { id: eventId }, include: { applicationSettings: true, applicationFields: { orderBy: [{ sortOrder: "asc" }, { key: "asc" }] } } });
  if (!event) throw new NotFoundError();
  const [rows, total, faculties] = await Promise.all([
    db.application.findMany({ where: { eventId }, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20, select: { id: true, fullName: true, studentNumber: true, category: true, studentStatus: true, status: true, createdAt: true, faculty: { select: { name: true } } } }),
    db.application.count({ where: { eventId } }),
    db.faculty.findMany({ orderBy: { name: "asc" }, include: { departments: { orderBy: { name: "asc" } } } }),
  ]);
  return { event, rows, total, faculties, pageCount: Math.max(1, Math.ceil(total / 20)) };
}
export async function getManageableApplication(actor: Actor, eventId: string, applicationId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const application = await db.application.findFirst({ where: { id: applicationId, eventId }, include: { event: true, faculty: true, files: { orderBy: { createdAt: "desc" }, select: { id: true, originalName: true, size: true, createdAt: true } }, answers: { select: { labelSnapshot: true, value: true } } } });
  if (!application) throw new NotFoundError();
  return application;
}
