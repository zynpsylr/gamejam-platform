import "server-only";
import { db } from "@/lib/db";
import { type Actor, hasEventRole } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { creativeFieldSchema, creativeInputsSchema, DEFAULT_CREATIVE_FIELDS, validateCreativeValue } from "./schemas";

/** Girdiler son tarihe kadar; son tarih yoksa takımlar yayınlanana kadar düzenlenebilir. */
export function creativeInputsOpen(event: { creativeInputDeadline: Date | null; teamsPublishedAt: Date | null }, now = new Date()) {
  if (event.teamsPublishedAt) return false;
  return !event.creativeInputDeadline || now < event.creativeInputDeadline;
}

export async function saveCreativeField(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { id, ...data } = creativeFieldSchema.parse(raw);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (id) {
      const existing = await tx.creativeInputField.findFirst({ where: { id, eventId }, include: { _count: { select: { inputs: true } } } });
      if (!existing) throw new NotFoundError("Alan bulunamadı.");
      // Girdi toplanmış alanın türü değişirse eski değerler anlamsızlaşır.
      if (existing._count.inputs && existing.type !== data.type) throw new ConflictError("Girdi toplanmış alanın türü değiştirilemez; alanı pasifleştirip yenisini ekleyin.");
    }
    const field = id ? await tx.creativeInputField.update({ where: { id }, data }) : await tx.creativeInputField.create({ data: { eventId, ...data } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: id ? "creative.field_updated" : "creative.field_created", entityType: "CreativeInputField", entityId: field.id, metadata: data });
    return field;
  });
}

export async function addDefaultCreativeFields(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (await tx.creativeInputField.count({ where: { eventId } })) throw new ConflictError("Bu etkinlikte zaten yaratıcı girdi alanı var.");
    await tx.creativeInputField.createMany({ data: DEFAULT_CREATIVE_FIELDS.map((f) => ({ eventId, ...f })) });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "creative.defaults_added", entityType: "Event", entityId: eventId });
  });
}

/** Katılımcı kendi girdilerini kaydeder; boş bırakılan isteğe bağlı alanın değeri silinir, zorunlu alan boş bırakılamaz. */
export async function saveMyCreativeInputs(actor: Actor, eventId: string, raw: unknown, now = new Date()) {
  if (!(await hasEventRole(actor, eventId, ["PARTICIPANT"]))) throw new NotFoundError("Etkinlik bulunamadı.");
  const { values } = creativeInputsSchema.parse(raw);
  const event = await db.event.findUnique({ where: { id: eventId }, select: { creativeInputDeadline: true, teamsPublishedAt: true, publishStatus: true } });
  if (!event || event.publishStatus !== "PUBLISHED") throw new NotFoundError("Etkinlik bulunamadı.");
  if (!creativeInputsOpen(event, now)) throw new ConflictError("Yaratıcı girdi süresi sona erdi.");
  const fields = await db.creativeInputField.findMany({ where: { eventId, isActive: true } });
  const errors: Record<string, string[]> = {};
  for (const f of fields) {
    const value = values[f.id] ?? "";
    if (!value) { if (f.required) errors[f.id] = [f.label + " zorunlu."]; continue; }
    const problem = validateCreativeValue(f.type, value);
    if (problem) errors[f.id] = [f.label + ": " + problem];
  }
  if (Object.keys(errors).length) throw new ValidationError("Girdileri kontrol edin. " + Object.values(errors)[0][0], errors);
  await db.$transaction(async (tx) => {
    for (const f of fields) {
      const value = values[f.id] ?? "";
      if (value) await tx.creativeInput.upsert({ where: { fieldId_userId: { fieldId: f.id, userId: actor.id } }, create: { fieldId: f.id, userId: actor.id, value: f.type === "COLOR" ? value.toUpperCase() : value }, update: { value: f.type === "COLOR" ? value.toUpperCase() : value } });
      else await tx.creativeInput.deleteMany({ where: { fieldId: f.id, userId: actor.id } });
    }
    await writeAudit(tx, { actorId: actor.id, eventId, action: "creative.inputs_saved", entityType: "Event", entityId: eventId });
  });
}
