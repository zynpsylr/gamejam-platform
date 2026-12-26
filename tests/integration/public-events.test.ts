import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { getDraftEventPreview, getPublicEvent, listPublicEvents } from "@/modules/events/queries";
import { publicEventFilterSchema } from "@/modules/events/schemas";
import { addMembership, createActor, createTestEvent, createTestUser, resetDatabase } from "../helpers/factories";

const now = new Date("2027-03-01T10:00:00Z");
const day = 86_400_000;
const filter = (raw: Record<string, unknown> = {}) => publicEventFilterSchema.parse(raw);

describe("herkese açık etkinlik listesi ve detayı", () => {
  beforeEach(resetDatabase);

  async function seed() {
    const current = await createTestEvent({ name: "Bahar Kampı", year: 2027, publishStatus: "PUBLISHED", phase: "APPLICATION", startsAt: new Date(now.getTime() + 10 * day), endsAt: new Date(now.getTime() + 20 * day), location: "Çağış" });
    const ended = await createTestEvent({ name: "Kış Jam", year: 2026, publishStatus: "PUBLISHED", phase: "RESULTS", startsAt: new Date(now.getTime() - 30 * day), endsAt: new Date(now.getTime() - day) });
    const archived = await createTestEvent({ name: "İlk Kamp", year: 2025, publishStatus: "ARCHIVED", phase: "COMPLETED", startsAt: new Date(now.getTime() - 400 * day), endsAt: new Date(now.getTime() - 390 * day) });
    const draft = await createTestEvent({ name: "Gizli Taslak", year: 2027 });
    return { current, ended, archived, draft };
  }

  it("taslakları göstermez; aktif/geçmiş, yıl ve arama filtreleri sunucuda uygulanır", async () => {
    const { current, ended, archived } = await seed();
    const all = await listPublicEvents(filter(), now);
    expect(all.rows.map((e) => e.name)).toEqual(["Bahar Kampı", "Kış Jam", "İlk Kamp"]);
    expect(all.years).toEqual([2027, 2026, 2025]);
    expect((await listPublicEvents(filter({ when: "current" }), now)).rows.map((e) => e.id)).toEqual([current.id]);
    expect((await listPublicEvents(filter({ when: "past" }), now)).rows.map((e) => e.id)).toEqual([ended.id, archived.id]);
    expect((await listPublicEvents(filter({ year: "2025" }), now)).rows.map((e) => e.id)).toEqual([archived.id]);
    expect((await listPublicEvents(filter({ q: "çağış" }), now)).rows.map((e) => e.id)).toEqual([current.id]);
    expect((await listPublicEvents(filter({ q: "taslak" }), now)).total).toBe(0);
  });

  it("geçersiz filtre değerlerini yok sayar ve sayfalar", async () => {
    await seed();
    const parsed = filter({ when: "hepsi", year: "abc", page: "-4" });
    expect(parsed).toEqual({ q: undefined, year: undefined, when: undefined, page: 1 });
    expect((await listPublicEvents(filter({ page: "2" }), now)).rows).toHaveLength(0);
  });

  it("detayda yalnızca izinli ekip ve herkese açık alanlar döner; taslak bulunamaz", async () => {
    const { current, draft, archived } = await seed();
    const visible = await createTestUser({ name: "Görünür Eğitmen" });
    const hidden = await createTestUser({ name: "Gizli Eğitmen" });
    const jury = await createTestUser({ name: "Jüri" });
    await db.eventMembership.create({ data: { eventId: current.id, userId: visible.id, role: "INSTRUCTOR", isPublic: true } });
    await addMembership(current.id, hidden.id, "INSTRUCTOR");
    await db.eventMembership.create({ data: { eventId: current.id, userId: jury.id, role: "JURY", isPublic: true } });
    const detail = await getPublicEvent(current.slug);
    expect(detail.memberships.map((m) => m.user.name)).toEqual(["Görünür Eğitmen"]);
    expect(JSON.stringify(detail)).not.toContain("@kamp.test");
    await expect(getPublicEvent(draft.slug)).rejects.toBeInstanceOf(NotFoundError);
    await expect(getPublicEvent("olmayan-etkinlik")).rejects.toBeInstanceOf(NotFoundError);
    expect((await getPublicEvent(archived.slug)).publishStatus).toBe("ARCHIVED");
  });

  it("taslak ön izlemesini yalnızca etkinliğin organizatörü ve sistem yöneticisi açar", async () => {
    const { current, draft } = await seed();
    const organizer = await createActor(); await addMembership(draft.id, organizer.id, "ORGANIZER");
    const instructor = await createActor(); await addMembership(draft.id, instructor.id, "INSTRUCTOR");
    const otherOrganizer = await createActor(); await addMembership(current.id, otherOrganizer.id, "ORGANIZER");
    for (const actor of [organizer, await createActor({ globalRoles: ["SYSTEM_ADMIN"] })]) expect((await getDraftEventPreview(actor, draft.slug)).event.name).toBe("Gizli Taslak");
    for (const actor of [instructor, otherOrganizer]) await expect(getDraftEventPreview(actor, draft.slug)).rejects.toBeInstanceOf(NotFoundError);
    await expect(getDraftEventPreview(otherOrganizer, current.slug)).rejects.toBeInstanceOf(NotFoundError);
    expect(JSON.stringify(await getDraftEventPreview(organizer, draft.slug))).not.toContain("@kamp.test");
  });
});
