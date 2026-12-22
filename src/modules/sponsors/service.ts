import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { discardImage, storeImage } from "@/lib/storage";
import { writeAudit } from "@/modules/audit/service";
import { lockEditableEvent } from "@/modules/events/lock";
import { requireEventOrganizer } from "@/modules/trainings/access";
import { DEFAULT_CATEGORIES, categorySchema, sponsorSchema, transactionSchema, voidSchema } from "./schemas";

const DUPLICATE_SPONSOR = "Bu etkinlikte aynı adla etkin bir sponsor var.";

/** Sponsor oluşturur/günceller. Logo verilirse yeniden kodlanır; işlem başarısız olursa yeni dosya silinir. */
export async function saveSponsor(actor: Actor, eventId: string, sponsorId: string | null, raw: unknown, logo: File | null = null) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = sponsorSchema.parse(raw);
  const data = { ...input, cashAmount: input.contribution === "IN_KIND" ? null : input.cashAmount, inKindDescription: input.contribution === "CASH" ? null : input.inKindDescription };
  const logoKey = logo && logo.size ? await storeImage(logo, 800) : null;
  let previousLogo: string | null = null;
  try {
    await db.$transaction(async (tx) => {
      await lockEditableEvent(tx, eventId);
      if (!sponsorId) {
        const sponsor = await tx.sponsor.create({ data: { eventId, ...data, logoKey } });
        await writeAudit(tx, { actorId: actor.id, eventId, action: "sponsor.created", entityType: "Sponsor", entityId: sponsor.id, metadata: { name: sponsor.name } });
        return;
      }
      const current = await tx.sponsor.findFirst({ where: { id: sponsorId, eventId }, select: { logoKey: true } });
      if (!current) throw new NotFoundError("Sponsor bulunamadı.");
      const changed = await tx.sponsor.updateMany({ where: { id: sponsorId, eventId, version }, data: { ...data, ...(logoKey ? { logoKey } : {}), version: { increment: 1 } } });
      if (!changed.count) throw new ConflictError("Sponsor başka biri tarafından değiştirildi. Sayfayı yenileyin.");
      await writeAudit(tx, { actorId: actor.id, eventId, action: "sponsor.updated", entityType: "Sponsor", entityId: sponsorId, metadata: { isActive: data.isActive, logo: !!logoKey } });
      if (logoKey) previousLogo = current.logoKey;
    });
  } catch (error) {
    if (logoKey) await discardImage(logoKey);
    if (isUniqueViolation(error)) throw new ConflictError(DUPLICATE_SPONSOR);
    throw error;
  }
  if (previousLogo) await discardImage(previousLogo);
}

export async function addDefaultCategories(actor: Actor, eventId: string) {
  await requireEventOrganizer(actor, eventId);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    if (await tx.budgetCategory.count({ where: { eventId } })) throw new ConflictError("Bu etkinlikte zaten bütçe kategorisi var.");
    await tx.budgetCategory.createMany({ data: DEFAULT_CATEGORIES.map((c) => ({ eventId, ...c })) });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "budget.categories_defaults", entityType: "Event", entityId: eventId });
  });
}

export async function saveCategory(actor: Actor, eventId: string, categoryId: string | null, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const { version, ...input } = categorySchema.parse(raw);
  try {
    await db.$transaction(async (tx) => {
      await lockEditableEvent(tx, eventId);
      if (!categoryId) {
        const c = await tx.budgetCategory.create({ data: { eventId, ...input } });
        await writeAudit(tx, { actorId: actor.id, eventId, action: "budget.category_created", entityType: "BudgetCategory", entityId: c.id });
        return;
      }
      const current = await tx.budgetCategory.findFirst({ where: { id: categoryId, eventId }, select: { kind: true, _count: { select: { transactions: true } } } });
      if (!current) throw new NotFoundError("Kategori bulunamadı.");
      if (current.kind !== input.kind && current._count.transactions) throw new ConflictError("Kaydı olan kategorinin türü (gelir/gider) değiştirilemez.");
      const changed = await tx.budgetCategory.updateMany({ where: { id: categoryId, eventId, version }, data: { ...input, version: { increment: 1 } } });
      if (!changed.count) throw new ConflictError("Kategori başka biri tarafından değiştirildi. Sayfayı yenileyin.");
      await writeAudit(tx, { actorId: actor.id, eventId, action: "budget.category_updated", entityType: "BudgetCategory", entityId: categoryId, metadata: { plannedAmount: input.plannedAmount, isActive: input.isActive } });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Aynı adla etkin bir kategori var.");
    throw error;
  }
}

export async function addTransaction(actor: Actor, eventId: string, raw: unknown) {
  await requireEventOrganizer(actor, eventId);
  const input = transactionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    await lockEditableEvent(tx, eventId);
    const category = await tx.budgetCategory.findFirst({ where: { id: input.categoryId, eventId, isActive: true }, select: { kind: true } });
    if (!category) throw new ValidationError("Geçerli bir kategori seçin.", { categoryId: ["Geçerli bir kategori seçin."] });
    if (input.sponsorId) {
      if (category.kind !== "INCOME") throw new ValidationError("Sponsor yalnızca gelir kaydına bağlanabilir.", { sponsorId: ["Sponsor yalnızca gelir kaydına bağlanabilir."] });
      if (!(await tx.sponsor.count({ where: { id: input.sponsorId, eventId } }))) throw new ValidationError("Sponsor bulunamadı.", { sponsorId: ["Sponsor bulunamadı."] });
    }
    const t = await tx.budgetTransaction.create({ data: { eventId, ...input, createdById: actor.id } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "budget.transaction_created", entityType: "BudgetTransaction", entityId: t.id, metadata: { kind: category.kind, amount: input.amount } });
    return t;
  });
}

/** Kayıt silinmez; gerekçeyle iptal edilir ve toplamlardan düşer. */
export async function voidTransaction(actor: Actor, transactionId: string, raw: unknown) {
  const { reason } = voidSchema.parse(raw);
  const t = await db.budgetTransaction.findUnique({ where: { id: transactionId }, select: { eventId: true, amount: true } });
  if (!t) throw new NotFoundError("Kayıt bulunamadı.");
  await requireEventOrganizer(actor, t.eventId);
  await db.$transaction(async (tx) => {
    await lockEditableEvent(tx, t.eventId);
    const changed = await tx.budgetTransaction.updateMany({ where: { id: transactionId, status: "ACTIVE" }, data: { status: "VOIDED", voidedAt: new Date(), voidedById: actor.id, voidReason: reason } });
    if (!changed.count) throw new ConflictError("Kayıt zaten iptal edilmiş.");
    await writeAudit(tx, { actorId: actor.id, eventId: t.eventId, action: "budget.transaction_voided", entityType: "BudgetTransaction", entityId: transactionId, metadata: { amount: t.amount.toFixed(2), reason } });
  });
}
