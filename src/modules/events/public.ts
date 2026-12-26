/**
 * Herkese açık sitenin etkinlik kuralları (saf fonksiyonlar; veritabanına dokunmaz, birim testlidir).
 * Ana sayfada hangi etkinliğin öne çıkacağı, geri sayımın hedefi, başvuru butonunun durumu
 * ve dört adımlı süreç haritası burada belirlenir.
 */
import type { EventPhase } from "@/generated/prisma/enums";
import { PHASE_ORDER } from "@/config/events";
import type { EventDates } from "@/modules/events/lifecycle";

type Candidate = EventDates & { id: string; phase: EventPhase };

/** Başvuru dönemi şu an açık mı (aşama + tarih penceresi birlikte). */
export function isApplicationWindowOpen(event: Candidate, now: Date): boolean {
  const { applicationOpensAt: opens, applicationClosesAt: closes } = event;
  return event.phase === "APPLICATION" && !!opens && !!closes && opens <= now && now < closes;
}

/**
 * Öne çıkan etkinlik kuralı (yalnızca YAYINDA olan etkinlikler arasından; taslak ve arşiv aday değildir):
 *  1. Başvurusu şu an açık olan etkinlik (birden fazlaysa başvurusu en erken kapanan),
 *  2. yoksa henüz bitmemiş etkinlik (devam eden ya da yaklaşan; başlangıcı en erken olan),
 *  3. yoksa en son biten etkinlik.
 * Eşitlikte kimlik sırası kullanılır; sonuç her çağrıda aynıdır.
 */
export function selectFeaturedEvent<T extends Candidate>(events: readonly T[], now: Date): T | null {
  const time = (date: Date | null, fallback: number) => date?.getTime() ?? fallback;
  const byId = (a: T, b: T) => a.id.localeCompare(b.id);

  const applying = events
    .filter((e) => isApplicationWindowOpen(e, now))
    .sort((a, b) => time(a.applicationClosesAt, Infinity) - time(b.applicationClosesAt, Infinity) || byId(a, b));
  if (applying.length) return applying[0];

  const ongoing = events
    .filter((e) => e.phase !== "COMPLETED" && (!e.endsAt || e.endsAt > now))
    .sort((a, b) => time(a.startsAt, Infinity) - time(b.startsAt, Infinity) || byId(a, b));
  if (ongoing.length) return ongoing[0];

  const ended = [...events].sort((a, b) => time(b.endsAt, -Infinity) - time(a.endsAt, -Infinity) || byId(a, b));
  return ended[0] ?? null;
}

/** Geçmiş etkinlik: arşivlenmiş ya da tamamlanmış/bitiş tarihi geçmiş yayındaki etkinlik. */
export function isPastEvent(event: Candidate & { publishStatus: string }, now: Date): boolean {
  if (event.publishStatus === "ARCHIVED") return true;
  return event.phase === "COMPLETED" || (!!event.endsAt && event.endsAt <= now);
}

/**
 * Ziyaretçiye gösterilen durum etiketi. "Yayında" yalnızca sitenin görünürlüğünü anlatan bir yönetim terimidir;
 * ziyaretçi bunun yerine etkinliğin gerçekte nerede olduğunu görür.
 */
export function getPublicPhaseLabel(event: Candidate, now: Date): string {
  switch (event.phase) {
    case "PRE_APPLICATION": return "Başvurular yakında";
    case "APPLICATION":
      if (isApplicationWindowOpen(event, now)) return "Başvurular açık";
      return event.applicationOpensAt && now < event.applicationOpensAt ? "Başvurular yakında" : "Başvurular kapandı";
    case "CANDIDATE_REVIEW":
    case "PARTICIPATION_CONFIRMATION": return "Başvurular değerlendiriliyor";
    case "TRAINING": return "Eğitimler sürüyor";
    case "TEAM_FORMATION": return "Takımlar kuruluyor";
    case "COMPETITION": return "Game Jam sürüyor";
    case "JURY_EVALUATION": return "Jüri değerlendiriyor";
    case "RESULTS": return "Sonuçlar";
    case "COMPLETED": return "Tamamlandı";
  }
}

/**
 * Takımlar, oyunlar ve galeri etkinlik sayfasında yalnızca Game Jam başladıktan sonra görünür. Öncesinde sayfa o aşamaya
 * uygun bilgileri (tarihler, program, başvuru, SSS) gösterir; organizatör içeriği erkenden hazırlamış olsa bile.
 */
export function showsCompetitionContent(phase: EventPhase): boolean {
  return PHASE_ORDER.indexOf(phase) >= PHASE_ORDER.indexOf("COMPETITION");
}

/** `from`: hedefe giden dönemin başlangıcı (ilerleme çubuğu için); bilinmiyorsa null. */
export type CountdownTarget = { label: string; at: Date; from: Date | null; periodLabel: string };

/**
 * Aşamaya göre geri sayım hedefi. Hedef geçmişteyse null (negatif sayaç gösterilmez).
 * Game Jam'in kendi başlangıç/bitiş tarihleri Game Jam modülüyle (Aşama 4) gelecek; o zamana kadar
 * eğitim ve yarışma aşamalarında etkinlik bitişi hedeflenir.
 */
export function getCountdownTarget(event: Candidate, now: Date): CountdownTarget | null {
  const target = ((): CountdownTarget | null => {
    switch (event.phase) {
      case "PRE_APPLICATION":
        return event.applicationOpensAt
          ? { label: "Başvuruların açılmasına", at: event.applicationOpensAt, from: null, periodLabel: "Başvuru öncesi" }
          : null;
      case "APPLICATION":
        return event.applicationClosesAt
          ? { label: "Başvuruların kapanmasına", at: event.applicationClosesAt, from: event.applicationOpensAt, periodLabel: "Başvuru dönemi" }
          : null;
      case "CANDIDATE_REVIEW":
      case "PARTICIPATION_CONFIRMATION":
        return event.startsAt ? { label: "Kampın başlamasına", at: event.startsAt, from: event.applicationClosesAt, periodLabel: "Değerlendirme dönemi" } : null;
      case "TRAINING":
      case "TEAM_FORMATION":
        return event.endsAt ? { label: "Etkinliğin bitmesine", at: event.endsAt, from: event.startsAt, periodLabel: "Kamp süresi" } : null;
      case "COMPETITION":
        return event.endsAt ? { label: "Yarışmanın bitmesine", at: event.endsAt, from: event.startsAt, periodLabel: "Kamp süresi" } : null;
      default:
        return null;
    }
  })();
  return target && target.at > now ? target : null;
}

export type ApplicationCta =
  | { state: "open"; closesAt: Date }
  /** Dönem açık ama başvuru modülü henüz yayında değil: buton pasif, açıklama gösterilir. */
  | { state: "unavailable"; closesAt: Date }
  | { state: "upcoming"; opensAt: Date | null }
  | { state: "closed" };

export function getApplicationCta(event: Candidate, now: Date, applicationModuleReady: boolean): ApplicationCta {
  if (isApplicationWindowOpen(event, now)) {
    return applicationModuleReady ? { state: "open", closesAt: event.applicationClosesAt! } : { state: "unavailable", closesAt: event.applicationClosesAt! };
  }
  const notYet = event.phase === "PRE_APPLICATION" || (event.phase === "APPLICATION" && !!event.applicationOpensAt && now < event.applicationOpensAt);
  return notYet ? { state: "upcoming", opensAt: event.applicationOpensAt } : { state: "closed" };
}

/** Ziyaretçiye gösterilen beş adımlı süreç. */
export const JOURNEY_STEPS = [
  { key: "application", label: "Başvuru", description: "Başvurular alınır, adaylar değerlendirilir ve katılımcılar belirlenir." },
  { key: "training", label: "Eğitim Kampı", description: "Programcı ve tasarımcılar oyun geliştirme eğitimlerine katılır." },
  { key: "team", label: "Takım Oluşturma", description: "Programcı ve tasarımcılardan karma takımlar kurulur." },
  { key: "jam", label: "Game Jam", description: "Takımlar sınırlı sürede oynanabilir bir oyun geliştirir." },
  { key: "results", label: "Sonuçlar", description: "Jüri oyunları değerlendirir, sonuçlar açıklanır." },
] as const;
export type JourneyStepKey = (typeof JOURNEY_STEPS)[number]["key"];

const PHASE_TO_STEP: Record<EventPhase, number> = {
  PRE_APPLICATION: -1,
  APPLICATION: 0,
  CANDIDATE_REVIEW: 0,
  PARTICIPATION_CONFIRMATION: 0,
  TRAINING: 1,
  TEAM_FORMATION: 2,
  COMPETITION: 3,
  JURY_EVALUATION: 4,
  RESULTS: 4,
  COMPLETED: 5,
};

export type JourneyStepState = "done" | "current" | "upcoming";

/** Her adımın durumu. Başvuru öncesinde hiçbir adım "current" değildir; tamamlanan etkinlikte hepsi "done"dur. */
export function getJourneyStates(phase: EventPhase): JourneyStepState[] {
  const current = PHASE_TO_STEP[phase];
  return JOURNEY_STEPS.map((_, index) => (index < current ? "done" : index === current ? "current" : "upcoming"));
}

/** Kalan süreyi gün/saat/dakika/saniyeye böler; geçmiş hedefte hepsi 0 (negatif değer üretmez). */
export function splitRemaining(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
    done: total === 0,
  };
}
