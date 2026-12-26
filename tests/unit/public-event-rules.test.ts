import { describe, expect, it } from "vitest";
import {
  getApplicationCta,
  getCountdownTarget, getPublicPhaseLabel, showsCompetitionContent,
  getJourneyStates,
  isPastEvent,
  selectFeaturedEvent,
  splitRemaining,
} from "@/modules/events/public";
import type { EventPhase } from "@/generated/prisma/enums";

const now = new Date("2027-03-10T12:00:00Z");
const day = (offset: number) => new Date(now.getTime() + offset * 86_400_000);

function ev(id: string, phase: EventPhase, offsets: [number, number, number, number]) {
  const [opens, closes, starts, ends] = offsets;
  return { id, phase, applicationOpensAt: day(opens), applicationClosesAt: day(closes), startsAt: day(starts), endsAt: day(ends) };
}

describe("öne çıkan etkinlik kuralı", () => {
  const applying = ev("b-apply", "APPLICATION", [-5, 10, 20, 30]);
  const training = ev("a-train", "TRAINING", [-60, -40, -10, 5]);
  const upcoming = ev("c-soon", "PRE_APPLICATION", [20, 40, 50, 60]);
  const ended = ev("d-ended", "COMPLETED", [-200, -180, -170, -150]);
  const endedRecent = ev("e-ended", "COMPLETED", [-100, -90, -80, -60]);

  it("başvurusu açık olan etkinlik önceliklidir", () => {
    expect(selectFeaturedEvent([training, upcoming, applying], now)?.id).toBe("b-apply");
  });
  it("başvurusu açık etkinlik yoksa bitmemiş etkinliklerden başlangıcı en erken olan seçilir", () => {
    expect(selectFeaturedEvent([upcoming, training, ended], now)?.id).toBe("a-train");
  });
  it("hepsi bittiyse en son biten seçilir", () => {
    expect(selectFeaturedEvent([ended, endedRecent], now)?.id).toBe("e-ended");
  });
  it("aşaması APPLICATION olsa da tarih penceresi dışındaysa başvurusu açık sayılmaz", () => {
    const stale = ev("z-stale", "APPLICATION", [-30, -1, 20, 30]);
    expect(selectFeaturedEvent([stale, upcoming], now)?.id).toBe("z-stale"); // bitmemiş, başlangıcı daha erken
    expect(getApplicationCta(stale, now, true)).toEqual({ state: "closed" });
  });
  it("sıra girdiden bağımsızdır ve boş listede null döner", () => {
    const a = ev("x1", "APPLICATION", [-5, 10, 20, 30]);
    const b = ev("x2", "APPLICATION", [-5, 10, 20, 30]);
    expect(selectFeaturedEvent([b, a], now)?.id).toBe("x1");
    expect(selectFeaturedEvent([], now)).toBeNull();
  });
});

describe("geri sayım", () => {
  it("aşamaya göre doğru hedefi seçer", () => {
    expect(getCountdownTarget(ev("1", "PRE_APPLICATION", [3, 10, 20, 30]), now)?.label).toBe("Başvuruların açılmasına");
    expect(getCountdownTarget(ev("1", "APPLICATION", [-3, 10, 20, 30]), now)).toMatchObject({ at: day(10), from: day(-3) });
    expect(getCountdownTarget(ev("1", "CANDIDATE_REVIEW", [-30, -10, 20, 30]), now)?.at).toEqual(day(20));
    expect(getCountdownTarget(ev("1", "COMPETITION", [-30, -20, -10, 2]), now)?.label).toBe("Yarışmanın bitmesine");
  });
  it("geçmiş hedef ve sonuç aşamaları için sayaç yoktur (negatif sayaç gösterilmez)", () => {
    expect(getCountdownTarget(ev("1", "APPLICATION", [-30, -1, 20, 30]), now)).toBeNull();
    expect(getCountdownTarget(ev("1", "RESULTS", [-30, -20, -10, -1]), now)).toBeNull();
  });
  it("kalan süreyi böler ve negatif değer üretmez", () => {
    expect(splitRemaining(90_061_000)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1, done: false });
    expect(splitRemaining(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
  });
});

describe("başvuru butonu", () => {
  const open = ev("1", "APPLICATION", [-5, 10, 20, 30]);
  it("başvuru modülü hazır değilse dönem açık olsa da işlem sunulmaz", () => {
    expect(getApplicationCta(open, now, false)).toEqual({ state: "unavailable", closesAt: day(10) });
    expect(getApplicationCta(open, now, true)).toEqual({ state: "open", closesAt: day(10) });
  });
  it("başvuru öncesi ve kapanmış dönemler", () => {
    expect(getApplicationCta(ev("1", "PRE_APPLICATION", [5, 10, 20, 30]), now, true)).toEqual({ state: "upcoming", opensAt: day(5) });
    expect(getApplicationCta(ev("1", "TRAINING", [-50, -30, -5, 10]), now, true)).toEqual({ state: "closed" });
  });
});

describe("süreç haritası ve geçmiş etkinlik", () => {
  it("mevcut aşamayı işaretler", () => {
    expect(getJourneyStates("PRE_APPLICATION")).toEqual(["upcoming", "upcoming", "upcoming", "upcoming", "upcoming"]);
    expect(getJourneyStates("CANDIDATE_REVIEW")).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
    expect(getJourneyStates("TRAINING")).toEqual(["done", "current", "upcoming", "upcoming", "upcoming"]);
    expect(getJourneyStates("TEAM_FORMATION")).toEqual(["done", "done", "current", "upcoming", "upcoming"]);
    expect(getJourneyStates("COMPETITION")).toEqual(["done", "done", "done", "current", "upcoming"]);
    expect(getJourneyStates("RESULTS")).toEqual(["done", "done", "done", "done", "current"]);
    expect(getJourneyStates("COMPLETED")).toEqual(["done", "done", "done", "done", "done"]);
  });
  it("arşivlenmiş ya da bitmiş etkinlik geçmiştir", () => {
    expect(isPastEvent({ ...ev("1", "COMPLETED", [-50, -40, -30, -20]), publishStatus: "ARCHIVED" }, now)).toBe(true);
    expect(isPastEvent({ ...ev("1", "TRAINING", [-50, -40, -30, -1]), publishStatus: "PUBLISHED" }, now)).toBe(true);
    expect(isPastEvent({ ...ev("1", "TRAINING", [-50, -40, -30, 3]), publishStatus: "PUBLISHED" }, now)).toBe(false);
  });
});

describe("ziyaretçiye gösterilen aşama", () => {
  const event = { id: "e", phase: "APPLICATION" as const, applicationOpensAt: new Date("2026-01-10"), applicationClosesAt: new Date("2026-01-20"), startsAt: null, endsAt: null };

  it("başvuru etiketi tarihe göre değişir; diğer aşamalar kendi adını alır", () => {
    expect(getPublicPhaseLabel(event, new Date("2026-01-05"))).toBe("Başvurular yakında");
    expect(getPublicPhaseLabel(event, new Date("2026-01-15"))).toBe("Başvurular açık");
    expect(getPublicPhaseLabel(event, new Date("2026-01-25"))).toBe("Başvurular kapandı");
    expect(getPublicPhaseLabel({ ...event, phase: "TRAINING" }, new Date("2026-01-25"))).toBe("Eğitimler sürüyor");
  });

  it("takım, oyun ve galeri yalnızca Game Jam aşamasından itibaren görünür", () => {
    expect((["APPLICATION", "TRAINING", "TEAM_FORMATION"] as const).map(showsCompetitionContent)).toEqual([false, false, false]);
    expect((["COMPETITION", "RESULTS", "COMPLETED"] as const).map(showsCompetitionContent)).toEqual([true, true, true]);
  });
});
