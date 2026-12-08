import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hasEventRole, loadActor, requireEventRole } from "@/lib/authorization";
import { NotFoundError, ForbiddenError } from "@/lib/errors";
import { getManageableEvent, listManageableEvents, listEventOptions } from "@/modules/events/queries";
import { addMember, createEvent, updateEventGeneral } from "@/modules/events/service";
import { createUser } from "@/modules/users/service";
import { listUsers } from "@/modules/users/queries";
import { addMembership, createActor, createTestEvent, createTestUser, resetDatabase } from "../helpers/factories";

const general = (name: string, slug: string) => ({ name, year: 2027, slug, summary: "", description: "", location: "" });

describe("etkinlik bazlı yetkilendirme", () => {
  beforeEach(resetDatabase);

  it("organizatör yalnızca kendi etkinliğini görür; başka etkinlik için 'bulunamadı' alır", async () => {
    const organizer = await createActor();
    const own = await createTestEvent();
    const other = await createTestEvent();
    await addMembership(own.id, organizer.id, "ORGANIZER");

    await expect(getManageableEvent(organizer, own.id)).resolves.toMatchObject({ id: own.id });
    await expect(getManageableEvent(organizer, other.id)).rejects.toBeInstanceOf(NotFoundError);

    const list = await listManageableEvents(organizer, { page: 1 });
    expect(list.rows.map((e) => e.id)).toEqual([own.id]);
    expect((await listEventOptions(organizer)).map((e) => e.id)).toEqual([own.id]);
  });

  it("organizatör başka etkinliği düzenleyemez", async () => {
    const organizer = await createActor();
    const own = await createTestEvent();
    const other = await createTestEvent({ name: "Diğer Etkinlik" });
    await addMembership(own.id, organizer.id, "ORGANIZER");

    await expect(updateEventGeneral(organizer, other.id, general("Ele geçirildi", "ele-gecirildi"))).rejects.toBeInstanceOf(NotFoundError);
    expect((await db.event.findUniqueOrThrow({ where: { id: other.id } })).name).toBe("Diğer Etkinlik");
  });

  it("aynı etkinlikte eğitmen veya jüri rolü yönetim yetkisi vermez", async () => {
    const instructor = await createActor();
    const event = await createTestEvent();
    await addMembership(event.id, instructor.id, "INSTRUCTOR");
    await addMembership(event.id, instructor.id, "JURY");

    expect(await hasEventRole(instructor, event.id, ["INSTRUCTOR"])).toBe(true);
    expect(await hasEventRole(instructor, event.id, ["ORGANIZER"])).toBe(false);
    await expect(updateEventGeneral(instructor, event.id, general("X etkinliği", "x-etkinligi"))).rejects.toBeInstanceOf(NotFoundError);
  });

  it("bir kullanıcı farklı etkinliklerde farklı rollere sahip olabilir", async () => {
    const person = await createActor();
    const a = await createTestEvent();
    const b = await createTestEvent();
    await addMembership(a.id, person.id, "INSTRUCTOR");
    await addMembership(b.id, person.id, "ORGANIZER");

    expect(await hasEventRole(person, a.id, ["ORGANIZER"])).toBe(false);
    expect(await hasEventRole(person, b.id, ["ORGANIZER"])).toBe(true);
    await expect(requireEventRole(person, a.id, ["ORGANIZER"])).rejects.toBeInstanceOf(NotFoundError);
  });

  it("sistem yöneticisi tüm etkinliklerde yetkilidir", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const event = await createTestEvent();
    expect(await hasEventRole(admin, event.id, ["ORGANIZER"])).toBe(true);
  });

  it("organizatör etkinlik oluşturamaz, kullanıcı oluşturamaz ve kullanıcı listesini göremez", async () => {
    const organizer = await createActor();
    const event = await createTestEvent();
    await addMembership(event.id, organizer.id, "ORGANIZER");

    await expect(createEvent(organizer, { ...general("Yeni", ""), copyFromEventId: "" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createUser(organizer, { name: "Biri", email: "biri@kamp.test" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listUsers(organizer, { page: 1 })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("organizatör ekibe eğitmen ekleyebilir ama organizatör atayamaz", async () => {
    const organizer = await createActor();
    const event = await createTestEvent();
    await addMembership(event.id, organizer.id, "ORGANIZER");
    const target = await createTestUser();

    await expect(addMember(organizer, event.id, { email: target.email, role: "INSTRUCTOR" })).resolves.toMatchObject({ role: "INSTRUCTOR" });
    await expect(addMember(organizer, event.id, { email: target.email, role: "ORGANIZER" })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("pasif kullanıcı için actor yüklenmez", async () => {
    const user = await createTestUser({ isActive: false });
    expect(await loadActor(user.id)).toBeNull();
  });
});
