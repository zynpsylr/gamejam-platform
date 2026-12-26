import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { getHomePageData, getPublicEventArchive } from "@/modules/events/queries";
import { setMemberVisibility } from "@/modules/events/service";
import { addMembership, createActor, createTestEvent, createTestUser, resetDatabase } from "../helpers/factories";

const now = new Date("2027-03-10T12:00:00Z");
const day = (offset: number) => new Date(now.getTime() + offset * 86_400_000);
const dates = (o: [number, number, number, number]) => ({
  applicationOpensAt: day(o[0]),
  applicationClosesAt: day(o[1]),
  startsAt: day(o[2]),
  endsAt: day(o[3]),
});

describe("ana sayfa verisi", () => {
  beforeEach(resetDatabase);

  it("taslaklar hiçbir alanda görünmez; yayında etkinlik yoksa öne çıkan boştur", async () => {
    await createTestEvent({ name: "Gizli taslak", publishStatus: "DRAFT", phase: "APPLICATION", ...dates([-5, 10, 20, 30]) });
    const data = await getHomePageData(now);
    expect(data.featured).toBeNull();
    expect(data.current).toHaveLength(0);
    expect(data.past).toHaveLength(0);
  });

  it("öne çıkan etkinliği kurala göre seçer; diğerlerini yayındaki ve geçmiş olarak ayırır", async () => {
    const applying = await createTestEvent({ name: "Başvuruda", publishStatus: "PUBLISHED", phase: "APPLICATION", ...dates([-5, 10, 20, 30]) });
    const training = await createTestEvent({ name: "Eğitimde", publishStatus: "PUBLISHED", phase: "TRAINING", ...dates([-60, -40, -10, 5]) });
    const archived = await createTestEvent({ name: "Arşiv", publishStatus: "ARCHIVED", phase: "COMPLETED", ...dates([-400, -380, -360, -340]) });
    await createTestEvent({ name: "Taslak", publishStatus: "DRAFT", ...dates([-5, 10, 20, 30]) });

    const data = await getHomePageData(now);
    expect(data.featured?.id).toBe(applying.id);
    expect(data.current.map((e) => e.id)).toEqual([training.id]);
    expect(data.past.map((e) => e.id)).toEqual([archived.id]);
  });

  it("ekipte yalnızca izinli, aktif organizatör/eğitmenler; kişisel veri (e-posta) dönmez", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "APPLICATION", ...dates([-5, 10, 20, 30]) });
    const visible = await createTestUser({ name: "Görünen Eğitmen" });
    const hidden = await createTestUser({ name: "İzinsiz Eğitmen" });
    const inactive = await createTestUser({ name: "Pasif Eğitmen", isActive: false });
    const jury = await createTestUser({ name: "Jüri Üyesi" });
    for (const [user, role] of [[visible, "INSTRUCTOR"], [hidden, "INSTRUCTOR"], [inactive, "INSTRUCTOR"], [jury, "JURY"]] as const) {
      const m = await addMembership(event.id, user.id, role);
      if (user !== hidden) await db.eventMembership.update({ where: { id: m.id }, data: { isPublic: true } });
    }

    const data = await getHomePageData(now);
    expect(data.featured?.memberships.map((m) => m.user.name)).toEqual(["Görünen Eğitmen"]);
    expect(JSON.stringify(data)).not.toContain("@kamp.test");
  });
});

describe("ekip üyesi görünürlüğü", () => {
  beforeEach(resetDatabase);

  it("organizatör kendi etkinliğinde açar, denetim kaydı yazılır; katılımcı gösterilemez", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED" });
    const organizer = await createActor();
    await addMembership(event.id, organizer.id, "ORGANIZER");
    const instructor = await createTestUser();
    const membership = await addMembership(event.id, instructor.id, "INSTRUCTOR");
    const jury = await addMembership(event.id, (await createTestUser()).id, "JURY");
    const participant = await addMembership(event.id, (await createTestUser()).id, "PARTICIPANT");

    await setMemberVisibility(organizer, membership.id, { isPublic: true });
    expect((await db.eventMembership.findUniqueOrThrow({ where: { id: membership.id } })).isPublic).toBe(true);
    expect(await db.auditLog.count({ where: { action: "event.member_visibility_changed", entityId: membership.id } })).toBe(1);

    await expect(setMemberVisibility(organizer, participant.id, { isPublic: true })).rejects.toBeInstanceOf(ValidationError);

    // Jüri adı yalnızca izin verilmişse ve sonuçlar yayınlandıysa genel sayfada görünür.
    await setMemberVisibility(organizer, jury.id, { isPublic: true });
    expect((await getPublicEventArchive(event.id))?.jury).toEqual([]);
    await db.event.update({ where: { id: event.id }, data: { resultsPublishedAt: new Date() } });
    expect((await getPublicEventArchive(event.id))?.jury.map((j) => j.id)).toEqual([jury.id]);
  });

  it("yetkisiz kullanıcı için kayıt bulunamadı döner", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED" });
    const membership = await addMembership(event.id, (await createTestUser()).id, "INSTRUCTOR");
    const stranger = await createActor();
    await expect(setMemberVisibility(stranger, membership.id, { isPublic: true })).rejects.toBeInstanceOf(NotFoundError);
  });
});
