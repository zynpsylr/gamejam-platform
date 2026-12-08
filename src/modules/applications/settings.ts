import "server-only";
import { z } from "zod";
import { db, type DbTx } from "@/lib/db";
import { type Actor, requireEventRole, requireSystemAdmin } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { settingsSchema, fieldSchema } from "./schemas";
import { DEFAULT_APPLICATION_FIELDS } from "@/config/application-fields";
import { writeAudit } from "@/modules/audit/service";

async function editable(tx: DbTx, eventId: string) {
  await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId } });
  if (!event) throw new NotFoundError();
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik değiştirilemez.");
}
export async function saveApplicationSettings(actor: Actor, eventId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = settingsSchema.parse(raw);
  await db.$transaction(async tx => {
    await editable(tx, eventId);
    if (input.isEnabled && await tx.faculty.count({ where: { isActive: true } }) === 0) throw new ConflictError("Başvuruları açmadan önce fakülte listesini hazırlayın.");
    await tx.applicationSettings.upsert({ where: { eventId }, create: { eventId, ...input }, update: input });
    for (const field of DEFAULT_APPLICATION_FIELDS) await tx.applicationFormField.upsert({ where: { eventId_key: { eventId, key: field.key } }, update: {}, create: { eventId, ...field } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "application.settings_updated", entityType: "ApplicationSettings", entityId: eventId, metadata: input });
  });
}
export async function saveApplicationField(actor: Actor, eventId: string, raw: unknown) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const input = fieldSchema.parse(raw);
  await db.$transaction(async tx => {
    await editable(tx, eventId);
    const previous = await tx.applicationFormField.findUnique({ where: { eventId_key: { eventId, key: input.key } }, include: { _count: { select: { answers: true } } } });
    if (previous && previous.type !== input.type && previous._count.answers > 0) throw new ConflictError("Yanıt alınan alanın türü değiştirilemez; yeni bir alan oluşturun.");
    const field = await tx.applicationFormField.upsert({ where: { eventId_key: { eventId, key: input.key } }, create: { eventId, ...input }, update: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "application.field_updated", entityType: "ApplicationFormField", entityId: field.id });
  });
}
const catalogSchema = z.object({ facultyName: z.string().trim().min(3).max(150), departmentName: z.string().trim().max(150).default(""), isActive: z.boolean() });
export async function saveAcademicCatalog(actor: Actor, raw: unknown) {
  requireSystemAdmin(actor);
  const input = catalogSchema.parse(raw);
  await db.$transaction(async tx => {
    const faculty = await tx.faculty.upsert({ where: { name: input.facultyName }, create: { name: input.facultyName, isActive: input.isActive }, update: input.departmentName ? {} : { isActive: input.isActive } });
    if (input.departmentName) {
      if (input.departmentName.length < 3) throw new ValidationError("Bölüm adı en az üç karakter olmalı.");
      await tx.department.upsert({ where: { facultyId_name: { facultyId: faculty.id, name: input.departmentName } }, create: { facultyId: faculty.id, name: input.departmentName, isActive: input.isActive }, update: { isActive: input.isActive } });
    }
    await writeAudit(tx, { actorId: actor.id, action: "application.catalog_updated", entityType: "Faculty", entityId: faculty.id });
  });
}
