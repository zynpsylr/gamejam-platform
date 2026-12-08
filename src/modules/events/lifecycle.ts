/**
 * Etkinlik yaşam döngüsü kuralları (saf fonksiyonlar; veritabanına dokunmaz, birim testlidir).
 * Yayın durumu ve operasyonel aşama birbirinden bağımsız iki eksendir.
 */
import type { EventPhase, EventPublishStatus } from "@/generated/prisma/enums";
import { PHASE_ORDER } from "@/config/events";

export type EventDates = {
  applicationOpensAt: Date | null;
  applicationClosesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
};

export type DateField = keyof EventDates;
export type Decision = { ok: true } | { ok: false; reason: string };

const allow: Decision = { ok: true };
const deny = (reason: string): Decision => ({ ok: false, reason });

/** Tarih sırası: başvuru açılışı < kapanışı ≤ etkinlik başlangıcı < bitişi. Alan bazında hata döner. */
export function validateEventDates(dates: EventDates): Partial<Record<DateField, string>> {
  const errors: Partial<Record<DateField, string>> = {};
  const { applicationOpensAt: opens, applicationClosesAt: closes, startsAt: starts, endsAt: ends } = dates;
  if (opens && closes && opens >= closes) errors.applicationClosesAt = "Başvuru kapanışı, açılıştan sonra olmalı.";
  if (closes && starts && closes > starts) errors.startsAt = "Etkinlik, başvurular kapandıktan sonra başlamalı.";
  if (opens && starts && !closes && opens >= starts) errors.startsAt = "Etkinlik, başvuru açılışından sonra başlamalı.";
  if (starts && ends && starts >= ends) errors.endsAt = "Bitiş tarihi, başlangıçtan sonra olmalı.";
  return errors;
}

export function areDatesComplete(dates: EventDates): boolean {
  return Boolean(dates.applicationOpensAt && dates.applicationClosesAt && dates.startsAt && dates.endsAt);
}

type PublishContext = { isSystemAdmin: boolean; phase: EventPhase; dates: EventDates };

/** Yayın durumu geçişlerine izin verilip verilmediği. */
export function canChangePublishStatus(from: EventPublishStatus, to: EventPublishStatus, ctx: PublishContext): Decision {
  if (from === to) return deny("Etkinlik zaten bu durumda.");
  switch (`${from}->${to}`) {
    case "DRAFT->PUBLISHED":
      if (!areDatesComplete(ctx.dates)) return deny("Yayınlamak için tüm tarihler girilmeli.");
      if (Object.keys(validateEventDates(ctx.dates)).length > 0) return deny("Tarihler tutarlı değil.");
      return allow;
    case "PUBLISHED->DRAFT":
      if (ctx.phase !== "PRE_APPLICATION") return deny("Başvuru aşamasına geçmiş bir etkinlik taslağa alınamaz.");
      return allow;
    case "PUBLISHED->ARCHIVED":
      if (ctx.phase !== "COMPLETED") return deny("Yalnızca tamamlanmış etkinlikler arşivlenebilir.");
      return allow;
    case "ARCHIVED->PUBLISHED":
      if (!ctx.isSystemAdmin) return deny("Arşivden çıkarma yalnızca sistem yöneticisi tarafından yapılabilir.");
      return allow;
    default:
      return deny("Bu durum geçişine izin verilmiyor.");
  }
}

/** Bir aşamaya girmek için gereken tarih koşulu. Sonraki aşamalarda iş akışı koşulları da buraya eklenecek. */
function phaseEntryRequirement(phase: EventPhase, dates: EventDates, now: Date): string | null {
  switch (phase) {
    case "APPLICATION":
      if (!dates.applicationOpensAt) return "Başvuru açılış tarihi girilmeli.";
      if (now < dates.applicationOpensAt) return "Başvuru açılış tarihi henüz gelmedi.";
      if (dates.applicationClosesAt && now >= dates.applicationClosesAt) return "Başvuru dönemi sona ermiş.";
      return null;
    case "CANDIDATE_REVIEW":
      if (!dates.applicationClosesAt) return "Başvuru kapanış tarihi girilmeli.";
      if (now < dates.applicationClosesAt) return "Başvurular henüz kapanmadı.";
      return null;
    case "TRAINING":
      if (!dates.startsAt) return "Etkinlik başlangıç tarihi girilmeli.";
      if (now < dates.startsAt) return "Etkinlik henüz başlamadı.";
      return null;
    case "COMPLETED":
      if (!dates.endsAt) return "Etkinlik bitiş tarihi girilmeli.";
      if (now < dates.endsAt) return "Etkinlik henüz bitmedi.";
      return null;
    default:
      return null;
  }
}

type PhaseContext = { isSystemAdmin: boolean; publishStatus: EventPublishStatus; dates: EventDates; now: Date };

/**
 * Aşama geçişi: yalnızca bir sonraki aşamaya ilerlenebilir (tarih koşuluyla).
 * Bir adım geri alma yalnızca sistem yöneticisine açıktır.
 */
export function canChangePhase(from: EventPhase, to: EventPhase, ctx: PhaseContext): Decision {
  if (ctx.publishStatus === "ARCHIVED") return deny("Arşivlenmiş etkinliğin aşaması değiştirilemez.");
  const fromIndex = PHASE_ORDER.indexOf(from);
  const toIndex = PHASE_ORDER.indexOf(to);
  if (toIndex === fromIndex) return deny("Etkinlik zaten bu aşamada.");
  if (toIndex === fromIndex - 1) {
    return ctx.isSystemAdmin ? allow : deny("Aşamayı geri alma yalnızca sistem yöneticisi tarafından yapılabilir.");
  }
  if (toIndex !== fromIndex + 1) return deny("Aşamalar atlanamaz; yalnızca bir sonraki aşamaya geçilebilir.");
  if (ctx.publishStatus !== "PUBLISHED") return deny("Aşama ilerletmek için etkinlik yayında olmalı.");
  const requirement = phaseEntryRequirement(to, ctx.dates, ctx.now);
  return requirement ? deny(requirement) : allow;
}

export function nextPhase(phase: EventPhase): EventPhase | null {
  return PHASE_ORDER[PHASE_ORDER.indexOf(phase) + 1] ?? null;
}

export function previousPhase(phase: EventPhase): EventPhase | null {
  const index = PHASE_ORDER.indexOf(phase);
  return index > 0 ? PHASE_ORDER[index - 1] : null;
}
