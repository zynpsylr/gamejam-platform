import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ConflictError, ValidationError } from "@/lib/errors";
import {
  addFaq,
  addMember,
  changePhase,
  changePublishStatus,
  createEvent,
  updateEventDates,
  updateEventGeneral,
  updateEventTheme,
} from "@/modules/events/service";
import { addMembership, createActor, createTestEvent, createTestUser, resetDatabase } from "../helpers/factories";

const newEvent = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  year: 2027,
  slug: "",
  summary: "",
  description: "",
  location: "",
  copyFromEventId: "",
  ...extra,
});

const themeInput = (extra: Record<string, unknown> = {}) => ({
  primaryColor: "#12DDE3",
  secondaryColor: "#0957B8",
  accentColor: "#A3F34B",
  backgroundColor: "#07152F",
  surfaceColor: "#0C2850",
  textColor: "#F4F8FF",
  displayFont: "PIXELIFY_SANS",
  mascotImageUrl: "",
  logoUrl: "",
  coverImageUrl: "",
  homeSections: ["COUNTDOWN", "ABOUT"],
  ...extra,
});

const datesInput = {
  applicationOpensAt: "2027-03-01T10:00",
  applicationClosesAt: "2027-03-20T23:59",
  startsAt: "2027-04-01T09:00",
  endsAt: "2027-04-15T18:00",
};

describe("etkinlik yönetimi", () => {
  beforeEach(resetDatabase);

  it("etkinlik taslak olarak, ayar ve temasıyla oluşturulur ve denetim kaydı yazılır", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createEvent(admin, newEvent("Oyun Geliştirme Kampı"));

    expect(event).toMatchObject({ publishStatus: "DRAFT", phase: "PRE_APPLICATION", slug: "oyun-gelistirme-kampi-2027" });
    expect(await db.eventSettings.findUnique({ where: { eventId: event.id } })).not.toBeNull();
    expect(await db.eventTheme.findUnique({ where: { eventId: event.id } })).not.toBeNull();
    expect(await db.auditLog.count({ where: { eventId: event.id, action: "event.created" } })).toBe(1);
  });

  it("aynı ada sahip etkinliklere benzersiz kısa ad üretilir, elle verilen çakışan kısa ad reddedilir", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const a = await createEvent(admin, newEvent("Game Jam"));
    const b = await createEvent(admin, newEvent("Game Jam"));
    expect(a.slug).not.toBe(b.slug);
    await expect(createEvent(admin, newEvent("Başka", { slug: a.slug }))).rejects.toBeInstanceOf(ValidationError);
  });

  it("kopyalama ayarları, temayı ve SSS'yi taşır; ekip ve tarihleri taşımaz; kaynak etkinlik değişmez", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const source = await createEvent(admin, newEvent("Kamp 2026", { year: 2026 }));
    await db.eventSettings.update({ where: { eventId: source.id }, data: { programmerQuota: 30, designerQuota: 12 } });
    await updateEventTheme(admin, source.id, themeInput({ primaryColor: "#112233", accentColor: "#445566", backgroundColor: "#10131a", displayFont: "JERSEY_10" }));
    await updateEventDates(admin, source.id, datesInput);
    await addFaq(admin, source.id, { question: "Kimler katılabilir?", answer: "Tüm öğrenciler.", sortOrder: 1 });
    const staff = await createTestUser();
    await addMembership(source.id, staff.id, "INSTRUCTOR");

    const copy = await createEvent(admin, newEvent("Kamp 2027", { copyFromEventId: source.id }));

    const loaded = await db.event.findUniqueOrThrow({ where: { id: copy.id }, include: { settings: true, theme: true, faqs: true, memberships: true } });
    expect(loaded.copiedFromId).toBe(source.id);
    expect(loaded.settings).toMatchObject({ programmerQuota: 30, designerQuota: 12 });
    expect(loaded.theme).toMatchObject({ primaryColor: "#112233", accentColor: "#445566", backgroundColor: "#10131a", displayFont: "JERSEY_10" });
    expect(loaded.faqs).toHaveLength(1);
    expect(loaded.memberships).toHaveLength(0);
    expect(loaded.startsAt).toBeNull();

    // Yeni etkinlikte tema değişikliği eski etkinliği etkilemez.
    await updateEventTheme(admin, copy.id, themeInput({ primaryColor: "#000000", accentColor: "#ffffff" }));
    expect((await db.eventTheme.findUniqueOrThrow({ where: { eventId: source.id } })).primaryColor).toBe("#112233");
  });

  it("tutarsız tarihler servis katmanında reddedilir", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createEvent(admin, newEvent("Kamp"));
    await expect(updateEventDates(admin, event.id, { ...datesInput, endsAt: "2027-03-30T10:00" })).rejects.toThrow();
  });

  it("veritabanı CHECK kısıtı tutarsız tarihleri doğrudan yazımda da engeller", async () => {
    const event = await createTestEvent();
    await expect(
      db.event.update({ where: { id: event.id }, data: { startsAt: new Date("2027-04-10T00:00:00Z"), endsAt: new Date("2027-04-01T00:00:00Z") } }),
    ).rejects.toThrow();
  });

  it("tarihleri eksik etkinlik yayınlanamaz; tarihler girilince yayınlanır", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createEvent(admin, newEvent("Kamp"));
    await expect(changePublishStatus(admin, event.id, "PUBLISHED")).rejects.toBeInstanceOf(ConflictError);
    await updateEventDates(admin, event.id, datesInput);
    await changePublishStatus(admin, event.id, "PUBLISHED");
    const published = await db.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(published.publishStatus).toBe("PUBLISHED");
    expect(published.publishedAt).not.toBeNull();
    expect(await db.auditLog.count({ where: { eventId: event.id, action: "event.publish_status_changed" } })).toBe(1);
  });

  it("yayındaki etkinliğin tarihleri boşaltılamaz", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createEvent(admin, newEvent("Kamp"));
    await updateEventDates(admin, event.id, datesInput);
    await changePublishStatus(admin, event.id, "PUBLISHED");
    await expect(updateEventDates(admin, event.id, { ...datesInput, endsAt: "" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("aşama tarih koşuluna göre ilerler; organizatör geri alamaz", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const organizer = await createActor();
    const event = await createEvent(admin, newEvent("Kamp"));
    await addMembership(event.id, organizer.id, "ORGANIZER");
    await updateEventDates(admin, event.id, datesInput);
    await changePublishStatus(admin, event.id, "PUBLISHED");

    await expect(changePhase(organizer, event.id, "APPLICATION", new Date("2027-02-01T00:00:00Z"))).rejects.toBeInstanceOf(ConflictError);
    await changePhase(organizer, event.id, "APPLICATION", new Date("2027-03-02T00:00:00Z"));
    await expect(changePhase(organizer, event.id, "PRE_APPLICATION")).rejects.toBeInstanceOf(ConflictError);
    await changePhase(admin, event.id, "PRE_APPLICATION");
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).phase).toBe("PRE_APPLICATION");
    expect(await db.auditLog.count({ where: { eventId: event.id, action: "event.phase_changed" } })).toBe(2);
  });

  it("eş zamanlı iki aşama değişikliğinden yalnızca biri uygulanır", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createEvent(admin, newEvent("Kamp"));
    await updateEventDates(admin, event.id, datesInput);
    await changePublishStatus(admin, event.id, "PUBLISHED");

    const when = new Date("2027-03-02T00:00:00Z");
    const results = await Promise.allSettled([
      changePhase(admin, event.id, "APPLICATION", when),
      changePhase(admin, event.id, "APPLICATION", when),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.auditLog.count({ where: { eventId: event.id, action: "event.phase_changed" } })).toBe(1);
  });

  it("arşivlenmiş etkinlik düzenlenemez", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createTestEvent({ publishStatus: "ARCHIVED", phase: "COMPLETED", name: "Eski kamp" });
    await expect(
      updateEventGeneral(admin, event.id, { name: "Yeni ad", year: 2027, slug: event.slug, summary: "", description: "", location: "" }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).name).toBe("Eski kamp");
  });

  it("aynı kullanıcı aynı etkinliğe aynı rolle ikinci kez eklenemez; pasif kullanıcı eklenemez", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createTestEvent();
    const user = await createTestUser();
    const inactive = await createTestUser({ isActive: false });
    await addMember(admin, event.id, { email: user.email, role: "JURY" });
    await expect(addMember(admin, event.id, { email: user.email, role: "JURY" })).rejects.toBeInstanceOf(ConflictError);
    await expect(addMember(admin, event.id, { email: inactive.email, role: "JURY" })).rejects.toBeInstanceOf(ValidationError);
    await expect(addMember(admin, event.id, { email: "yok@kamp.test", role: "JURY" })).rejects.toBeInstanceOf(ValidationError);
  });
});
