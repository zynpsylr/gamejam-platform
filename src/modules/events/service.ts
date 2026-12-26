import "server-only";
import { archiveReadiness } from "./archive";
import type { EventPhase, EventPublishStatus } from "@/generated/prisma/enums";
import { db, type DbTx } from "@/lib/db";
import { type Actor, isSystemAdmin, requireEventRole, requireSystemAdmin } from "@/lib/authorization";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { ORGANIZER_ASSIGNABLE_ROLES, PUBLISHABLE_ROLES } from "@/config/roles";
import { PHASE_LABELS, PUBLISH_STATUS_LABELS } from "@/config/events";
import { slugify } from "@/utils/format";
import { writeAudit } from "@/modules/audit/service";
import { UPLOAD_URL } from "@/config/uploads";
import { releaseUpload, storeUpload } from "@/modules/uploads/service";
import { areDatesComplete, canChangePhase, canChangePublishStatus, validateEventDates } from "@/modules/events/lifecycle";
import {
  addMemberSchema,
  createEventSchema,
  eventDatesSchema,
  eventScheduleSchema,
  eventFaqSchema,
  eventGeneralSchema,
  eventSettingsSchema,
  eventThemeSchema,
  themeImageFieldSchema,
  memberVisibilitySchema,
} from "@/modules/events/schemas";

/** Etkinliği yönetme yetkisi: sistem yöneticisi veya o etkinliğin organizatörü. */
async function requireManage(actor: Actor, eventId: string) {
  await requireEventRole(actor, eventId, ["ORGANIZER"]);
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event) throw new NotFoundError("Etkinlik bulunamadı.");
  return event;
}

/** Arşivlenmiş etkinliklerin kayıtları korunur; değişiklik yapılamaz. */
function assertEditable(event: { publishStatus: EventPublishStatus }) {
  if (event.publishStatus === "ARCHIVED") throw new ConflictError("Arşivlenmiş etkinlik düzenlenemez.");
}

async function uniqueSlug(tx: DbTx, base: string): Promise<string> {
  const root = base || "etkinlik";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    if (!(await tx.event.findUnique({ where: { slug: candidate }, select: { id: true } }))) return candidate;
  }
  throw new ConflictError("Uygun bir kısa ad bulunamadı; farklı bir kısa ad girin.");
}

function slugConflict(error: unknown): never {
  if (isUniqueViolation(error)) throw new ValidationError("Bu kısa ad başka bir etkinlikte kullanılıyor.", { slug: ["Bu kısa ad kullanılıyor."] });
  throw error;
}

/**
 * Yeni etkinlik oluşturur. `copyFromEventId` verilirse yalnızca ayarlar, tema ve SSS kopyalanır;
 * ekip, başvuru, katılımcı, ödeme ve değerlendirme verileri kopyalanmaz. Yeni etkinlik taslak başlar, tarihleri boştur.
 */
export async function createEvent(actor: Actor, raw: unknown) {
  requireSystemAdmin(actor);
  const input = createEventSchema.parse(raw);

  return db
    .$transaction(async (tx) => {
      const source = input.copyFromEventId
        ? await tx.event.findUnique({ where: { id: input.copyFromEventId }, include: { settings: true, theme: true, faqs: true, creativeInputFields: { where: { isActive: true } } } })
        : null;
      if (input.copyFromEventId && !source) throw new NotFoundError("Kopyalanacak etkinlik bulunamadı.");

      const slug = input.slug ?? (await uniqueSlug(tx, slugify(`${input.name}-${input.year}`)));
      const event = await tx.event.create({
        data: {
          name: input.name,
          year: input.year,
          slug,
          summary: input.summary ?? source?.summary ?? null,
          description: input.description ?? source?.description ?? null,
          location: input.location ?? source?.location ?? null,
          createdById: actor.id,
          copiedFromId: source?.id ?? null,
          settings: {
            create: source?.settings
              ? {
                  programmerQuota: source.settings.programmerQuota,
                  designerQuota: source.settings.designerQuota,
                  contactEmail: source.settings.contactEmail,
                  contactPhone: source.settings.contactPhone,
                  minAttendanceRate: source.settings.minAttendanceRate,
                  lateThresholdMinutes: source.settings.lateThresholdMinutes,
                  teamCount: source.settings.teamCount,
                  programmersPerTeam: source.settings.programmersPerTeam,
                  designersPerTeam: source.settings.designersPerTeam,
                  mediaQuotaMb: source.settings.mediaQuotaMb,
                }
              : {},
          },
          theme: {
            create: source?.theme
              ? {
                  primaryColor: source.theme.primaryColor,
                  secondaryColor: source.theme.secondaryColor,
                  accentColor: source.theme.accentColor,
                  backgroundColor: source.theme.backgroundColor,
                  surfaceColor: source.theme.surfaceColor,
                  textColor: source.theme.textColor,
                  displayFont: source.theme.displayFont,
                  mascotImageUrl: source.theme.mascotImageUrl,
                  logoUrl: source.theme.logoUrl,
                  coverImageUrl: source.theme.coverImageUrl,
                  homeSections: source.theme.homeSections,
                }
              : {},
          },
          faqs: source ? { create: source.faqs.map(({ question, answer, sortOrder }) => ({ question, answer, sortOrder })) } : undefined,
          // Yaratıcı girdi alanlarının tanımı kopyalanır; katılımcı girdileri kopyalanmaz.
          creativeInputFields: source ? { create: source.creativeInputFields.map(({ label, type, required, sortOrder }) => ({ label, type, required, sortOrder })) } : undefined,
        },
      });
      await writeAudit(tx, {
        actorId: actor.id,
        eventId: event.id,
        action: source ? "event.copied" : "event.created",
        entityType: "Event",
        entityId: event.id,
        metadata: source ? { copiedFromId: source.id } : undefined,
      });
      return event;
    })
    .catch(slugConflict);
}

export async function updateEventGeneral(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const input = eventGeneralSchema.parse(raw);
  return db
    .$transaction(async (tx) => {
      const updated = await tx.event.update({ where: { id: eventId }, data: input });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "event.general_updated", entityType: "Event", entityId: eventId });
      return updated;
    })
    .catch(slugConflict);
}

/** Takvim kilometre taşları (eğitim, yaratıcı girdi, yarışma, teslim, jüri, sonuç). */
export async function updateEventSchedule(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const schedule = eventScheduleSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const updated = await tx.event.update({ where: { id: eventId }, data: { ...schedule, ...(schedule.resultsAt ? {} : { resultsScheduled: false }) } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "event.schedule_updated", entityType: "Event", entityId: eventId, metadata: Object.fromEntries(Object.entries(schedule).map(([k, v]) => [k, v ? (v as Date).toISOString() : null])) });
    return updated;
  });
}

export async function updateEventDates(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const dates = eventDatesSchema.parse(raw);
  // Yayındaki etkinliğin tarihleri boşaltılamaz (aşama kuralları tarihlere dayanır).
  if (event.publishStatus !== "DRAFT" && !areDatesComplete(dates)) {
    throw new ValidationError("Yayındaki etkinliğin tüm tarihleri dolu olmalı.");
  }
  const errors = validateEventDates(dates);
  if (Object.keys(errors).length > 0) {
    throw new ValidationError("Tarihler tutarlı değil.", Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])));
  }
  return db.$transaction(async (tx) => {
    const updated = await tx.event.update({ where: { id: eventId }, data: dates });
    await writeAudit(tx, {
      actorId: actor.id,
      eventId,
      action: "event.dates_updated",
      entityType: "Event",
      entityId: eventId,
      metadata: {
        before: {
          applicationOpensAt: event.applicationOpensAt?.toISOString() ?? null,
          applicationClosesAt: event.applicationClosesAt?.toISOString() ?? null,
          startsAt: event.startsAt?.toISOString() ?? null,
          endsAt: event.endsAt?.toISOString() ?? null,
        },
      },
    });
    return updated;
  });
}

export async function updateEventSettings(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const input = eventSettingsSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const settings = await tx.eventSettings.upsert({ where: { eventId }, create: { eventId, ...input }, update: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "event.settings_updated", entityType: "EventSettings", entityId: eventId });
    return settings;
  });
}

export async function updateEventTheme(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const input = eventThemeSchema.parse(raw);
  const { theme, previous } = await db.$transaction(async (tx) => {
    const previous = await tx.eventTheme.findUnique({ where: { eventId }, select: { mascotImageUrl: true, logoUrl: true, coverImageUrl: true } });
    for (const field of themeImageFieldSchema.options) {
      // Yüklenen görsel yalnızca yükleme işlemiyle bağlanır; başka bir kaydın dosya adresi elle yazılamaz.
      if (input[field] && UPLOAD_URL.test(input[field]) && input[field] !== previous?.[field]) throw new ValidationError("Görsel adresi geçersiz.", { [field]: ["Görseli dosya olarak yükleyin veya https adresi girin."] });
    }
    const theme = await tx.eventTheme.upsert({ where: { eventId }, create: { eventId, ...input }, update: input });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "event.theme_updated", entityType: "EventTheme", entityId: eventId });
    return { theme, previous };
  });
  for (const field of themeImageFieldSchema.options) if (previous && previous[field] !== theme[field]) await releaseUpload(previous[field]);
  return theme;
}

const THEME_IMAGE_WIDTH = { mascotImageUrl: 800, logoUrl: 800, coverImageUrl: 1920 } as const;

/** Etkinliğin logo, kapak veya maskot görselini yükler; `file` null ise kaldırır. */
export async function updateEventThemeImage(actor: Actor, eventId: string, rawField: unknown, file: File | null) {
  assertEditable(await requireManage(actor, eventId));
  const field = themeImageFieldSchema.parse(rawField);
  const url = file ? await storeUpload(file, THEME_IMAGE_WIDTH[field]) : null;
  let previous: string | null | undefined;
  try {
    previous = await db.$transaction(async (tx) => {
      const theme = await tx.eventTheme.findUnique({ where: { eventId }, select: { mascotImageUrl: true, logoUrl: true, coverImageUrl: true } });
      await tx.eventTheme.upsert({ where: { eventId }, create: { eventId, [field]: url }, update: { [field]: url } });
      await writeAudit(tx, { actorId: actor.id, eventId, action: "event.theme_image_updated", entityType: "EventTheme", entityId: eventId, metadata: { field, removed: !url } });
      return theme?.[field];
    });
  } catch (error) {
    await releaseUpload(url);
    throw error;
  }
  await releaseUpload(previous);
  return { url };
}

/** Yayın durumu değişikliği. Eş zamanlı değişikliğe karşı beklenen eski durumla koşullu güncellenir. */
export async function changePublishStatus(actor: Actor, eventId: string, to: EventPublishStatus) {
  const event = await requireManage(actor, eventId);
  const decision = canChangePublishStatus(event.publishStatus, to, { isSystemAdmin: isSystemAdmin(actor), phase: event.phase, dates: event });
  if (!decision.ok) throw new ConflictError(decision.reason);

  const now = new Date();
  return db.$transaction(async (tx) => {
    if (to === "ARCHIVED") {
      // Etkinlik satırı kilitlenir: açık iş oluşturan işlemler (lockEditableEvent) kontrol bitene kadar bekler.
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
      const blocking = (await archiveReadiness(eventId, tx)).filter((c) => c.blocking && c.count > 0);
      if (blocking.length) throw new ConflictError("Arşivlemeden önce tamamlanmalı: " + blocking.map((c) => `${c.label} (${c.count})`).join(", ") + ".");
    }
    const result = await tx.event.updateMany({
      where: { id: eventId, publishStatus: event.publishStatus },
      data: {
        publishStatus: to,
        publishedAt: to === "PUBLISHED" ? (event.publishedAt ?? now) : event.publishedAt,
        archivedAt: to === "ARCHIVED" ? now : null,
      },
    });
    if (result.count === 0) throw new ConflictError("Etkinlik başka biri tarafından değiştirildi. Sayfayı yenileyip tekrar deneyin.");
    await writeAudit(tx, {
      actorId: actor.id,
      eventId,
      action: "event.publish_status_changed",
      entityType: "Event",
      entityId: eventId,
      metadata: { from: event.publishStatus, to },
    });
    return { from: PUBLISH_STATUS_LABELS[event.publishStatus], to: PUBLISH_STATUS_LABELS[to] };
  });
}

/** Operasyonel aşama değişikliği (tarih ve rol kurallarıyla, iyimser kilitle). */
export async function changePhase(actor: Actor, eventId: string, to: EventPhase, now: Date = new Date()) {
  const event = await requireManage(actor, eventId);
  const decision = canChangePhase(event.phase, to, {
    isSystemAdmin: isSystemAdmin(actor),
    publishStatus: event.publishStatus,
    dates: event,
    now,
  });
  if (!decision.ok) throw new ConflictError(decision.reason);

  return db.$transaction(async (tx) => {
    // İş akışı koşulu: kabul listesi kesinleşmeden (tüm başvuruların sonucu açıklanmadan) katılım onayına geçilemez.
    if (to === "PARTICIPATION_CONFIRMATION" && (await tx.application.count({ where: { eventId, resultPublishedAt: null } })) > 0) {
      throw new ConflictError("Sonucu açıklanmamış başvurular var. Katılım onayına geçmeden önce sonuçları yayınlayın.");
    }
    const result = await tx.event.updateMany({ where: { id: eventId, phase: event.phase }, data: { phase: to } });
    if (result.count === 0) throw new ConflictError("Etkinlik başka biri tarafından değiştirildi. Sayfayı yenileyip tekrar deneyin.");
    await writeAudit(tx, {
      actorId: actor.id,
      eventId,
      action: "event.phase_changed",
      entityType: "Event",
      entityId: eventId,
      metadata: { from: event.phase, to },
    });
    return { from: PHASE_LABELS[event.phase], to: PHASE_LABELS[to] };
  });
}

// --- SSS ---------------------------------------------------------------------

export async function addFaq(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const input = eventFaqSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const faq = await tx.eventFaq.create({ data: { eventId, ...input } });
    await writeAudit(tx, { actorId: actor.id, eventId, action: "event.faq_created", entityType: "EventFaq", entityId: faq.id });
    return faq;
  });
}

async function requireFaq(actor: Actor, faqId: string) {
  const faq = await db.eventFaq.findUnique({ where: { id: faqId } });
  if (!faq) throw new NotFoundError();
  const event = await requireManage(actor, faq.eventId);
  assertEditable(event);
  return faq;
}

export async function updateFaq(actor: Actor, faqId: string, raw: unknown) {
  const faq = await requireFaq(actor, faqId);
  const input = eventFaqSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const updated = await tx.eventFaq.update({ where: { id: faq.id }, data: input });
    await writeAudit(tx, { actorId: actor.id, eventId: faq.eventId, action: "event.faq_updated", entityType: "EventFaq", entityId: faq.id });
    return updated;
  });
}

export async function deleteFaq(actor: Actor, faqId: string) {
  const faq = await requireFaq(actor, faqId);
  await db.$transaction(async (tx) => {
    await tx.eventFaq.delete({ where: { id: faq.id } });
    await writeAudit(tx, {
      actorId: actor.id,
      eventId: faq.eventId,
      action: "event.faq_deleted",
      entityType: "EventFaq",
      entityId: faq.id,
      metadata: { question: faq.question },
    });
  });
}

// --- Ekip (etkinlik rolleri) ---------------------------------------------------

/** Mevcut bir kullanıcıyı etkinliğe ekip rolüyle atar. Organizatör yalnızca eğitmen/yardımcı eğitmen/jüri atayabilir. */
export async function addMember(actor: Actor, eventId: string, raw: unknown) {
  const event = await requireManage(actor, eventId);
  assertEditable(event);
  const input = addMemberSchema.parse(raw);
  if (!isSystemAdmin(actor) && !(ORGANIZER_ASSIGNABLE_ROLES as readonly string[]).includes(input.role)) {
    throw new ForbiddenError("Organizatör rolünü yalnızca sistem yöneticisi atayabilir.");
  }
  const user = await db.user.findUnique({ where: { email: input.email }, select: { id: true, isActive: true } });
  if (!user) throw new ValidationError("Bu e-posta ile kayıtlı kullanıcı yok. Hesabı sistem yöneticisi oluşturmalı.", { email: ["Kullanıcı bulunamadı."] });
  if (!user.isActive) throw new ValidationError("Pasif bir kullanıcı atanamaz.", { email: ["Kullanıcı pasif."] });

  try {
    return await db.$transaction(async (tx) => {
      const membership = await tx.eventMembership.create({ data: { eventId, userId: user.id, role: input.role, assignedById: actor.id } });
      await writeAudit(tx, {
        actorId: actor.id,
        eventId,
        action: "event.member_added",
        entityType: "EventMembership",
        entityId: membership.id,
        metadata: { userId: user.id, role: input.role },
      });
      return membership;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Kullanıcının bu etkinlikte zaten bu rolü var.");
    throw error;
  }
}

/** Ekip üyesinin herkese açık sitede (ad, fotoğraf, rol) gösterilmesi. Yalnızca eğitmen ve organizatörler gösterilebilir. */
export async function setMemberVisibility(actor: Actor, membershipId: string, raw: unknown) {
  const membership = await db.eventMembership.findUnique({ where: { id: membershipId } });
  if (!membership) throw new NotFoundError();
  const event = await requireManage(actor, membership.eventId);
  assertEditable(event);
  const { isPublic } = memberVisibilitySchema.parse(raw);
  if (isPublic && !(PUBLISHABLE_ROLES as readonly string[]).includes(membership.role)) {
    throw new ValidationError("Bu rol herkese açık sitede gösterilemez.");
  }
  await db.$transaction(async (tx) => {
    await tx.eventMembership.update({ where: { id: membership.id }, data: { isPublic } });
    await writeAudit(tx, {
      actorId: actor.id,
      eventId: membership.eventId,
      action: "event.member_visibility_changed",
      entityType: "EventMembership",
      entityId: membership.id,
      metadata: { userId: membership.userId, role: membership.role, isPublic },
    });
  });
}

export async function removeMember(actor: Actor, membershipId: string) {
  const membership = await db.eventMembership.findUnique({ where: { id: membershipId } });
  if (!membership) throw new NotFoundError();
  const event = await requireManage(actor, membership.eventId);
  assertEditable(event);
  if (!isSystemAdmin(actor) && membership.role === "ORGANIZER") {
    throw new ForbiddenError("Organizatör atamasını yalnızca sistem yöneticisi kaldırabilir.");
  }
  await db.$transaction(async (tx) => {
    await tx.eventMembership.delete({ where: { id: membership.id } });
    await writeAudit(tx, {
      actorId: actor.id,
      eventId: membership.eventId,
      action: "event.member_removed",
      entityType: "EventMembership",
      entityId: membership.id,
      metadata: { userId: membership.userId, role: membership.role },
    });
  });
}
