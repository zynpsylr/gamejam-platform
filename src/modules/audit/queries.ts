import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { type Actor, requireSystemAdmin } from "@/lib/authorization";
import { db } from "@/lib/db";
import { parseLocalDateTime } from "@/utils/datetime";
import type { AuditFilter } from "./schemas";

export const AUDIT_PAGE_SIZE = 50;

/** Denetim kaydı: yalnızca sistem yöneticisi okur, hiçbir ekrandan değiştirilemez. Arama işlem kodu ve kişi adında yapılır. */
export async function listAuditLogs(actor: Actor, filter: AuditFilter) {
  requireSystemAdmin(actor);
  const from = filter.from ? parseLocalDateTime(filter.from + "T00:00") : null;
  const to = filter.to ? parseLocalDateTime(filter.to + "T00:00") : null;
  const where: Prisma.AuditLogWhereInput = {
    ...(filter.q ? { OR: [{ action: { contains: filter.q, mode: "insensitive" } }, { entityType: { contains: filter.q, mode: "insensitive" } }, { actor: { name: { contains: filter.q, mode: "insensitive" } } }] } : {}),
    ...(filter.event ? { eventId: filter.event } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: new Date(to.getTime() + 86_400_000) } : {}) } } : {}),
  };
  const total = await db.auditLog.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const page = Math.min(filter.page, pageCount);
  const [rows, events] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * AUDIT_PAGE_SIZE, take: AUDIT_PAGE_SIZE, select: { id: true, action: true, entityType: true, entityId: true, metadata: true, createdAt: true, actor: { select: { name: true } }, event: { select: { name: true } } } }),
    db.event.findMany({ orderBy: [{ year: "desc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  return { rows, events, total, page, pageCount };
}
