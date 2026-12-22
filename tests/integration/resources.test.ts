import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { allocateEquipment, returnEquipment, saveCateringPlan, saveEquipment, saveOrgTask, setOrgTaskStatus, setWorkspace } from "@/modules/resources/service";
import { getInventory, getOrgTasks, getResourcesAdmin, getTeamResources } from "@/modules/resources/queries";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));

async function setup() {
  const event = await createTestEvent({ publishStatus: "PUBLISHED" });
  const [admin, organizer, coOrganizer, participant, outsider] = await Promise.all([createActor({ globalRoles: ["SYSTEM_ADMIN"] }), createActor(), createActor(), createActor(), createActor()]);
  await db.eventMembership.createMany({ data: [
    { eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: coOrganizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: participant.id, role: "PARTICIPANT" },
  ] });
  const team = await db.team.create({ data: { eventId: event.id, number: 1, name: "Takım", members: { create: [{ eventId: event.id, userId: participant.id, category: "PROGRAMMER" }] } } });
  return { event, admin, organizer, coOrganizer, participant, outsider, team };
}

describe("kaynaklar, ikram ve organizasyon görevleri", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("envanter yalnızca yetkili kişilerce yönetilir; tahsis stoku aşamaz (eş zamanlı dahil), iade stoğu geri verir", async () => {
    const { event, admin, organizer, participant, team } = await setup();
    await expect(saveEquipment(organizer, null, { name: "Çizim tableti", category: "Donanım", quantity: 3 })).rejects.toThrow(/bulunamadı/);
    await saveEquipment(admin, null, { name: "Çizim tableti", category: "Donanım", serialNumber: "TB-1", quantity: 3 });
    await expect(saveEquipment(admin, null, { name: "Başka", category: "Donanım", serialNumber: "TB-1", quantity: 1 })).rejects.toThrow(/seri/);
    const tablet = await db.equipment.findFirstOrThrow();
    await expect(allocateEquipment(participant, event.id, { equipmentId: tablet.id, quantity: 1 })).rejects.toThrow(/bulunamadı/);
    await expect(allocateEquipment(organizer, event.id, { equipmentId: tablet.id, teamId: team.id, holderId: participant.id, quantity: 1 })).rejects.toThrow();
    const results = await Promise.allSettled([1, 2, 3].map(() => allocateEquipment(organizer, event.id, { equipmentId: tablet.id, teamId: team.id, quantity: 2 })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected").every((r) => /müsait/.test(String((r as PromiseRejectedResult).reason)))).toBe(true);
    await expect(saveEquipment(admin, tablet.id, { name: "Çizim tableti", category: "Donanım", serialNumber: "TB-1", quantity: 1, version: 0 })).rejects.toThrow(/tahsisli/);
    expect((await getInventory(admin)).items[0].allocated).toBe(2);
    expect((await getResourcesAdmin(organizer, event.id)).equipment[0].available).toBe(1);
    expect((await getTeamResources(team.id)).equipment).toHaveLength(1);
    const allocation = await db.equipmentAllocation.findFirstOrThrow();
    await db.event.update({ where: { id: event.id }, data: { publishStatus: "ARCHIVED" } });
    await returnEquipment(organizer, allocation.id);
    await expect(returnEquipment(organizer, allocation.id)).rejects.toThrow(/zaten/);
    expect((await getInventory(admin)).items[0].allocated).toBe(0);
    await expect(getInventory(organizer)).rejects.toThrow(/bulunamadı/);
  });

  it("çalışma alanı takıma bildirilir; ikram planı ve tahmini maliyet; görev yalnızca organizatöre atanır", async () => {
    const { event, organizer, coOrganizer, participant, outsider, team } = await setup();
    await expect(setWorkspace(organizer, event.id, { teamId: team.id, location: "" })).rejects.toThrow(/alanını/);
    await setWorkspace(organizer, event.id, { teamId: team.id, location: "B blok, Lab 2, masa 4" });
    await setWorkspace(organizer, event.id, { teamId: team.id, location: "B blok, Lab 3" });
    expect((await getTeamResources(team.id)).workspace?.location).toBe("B blok, Lab 3");
    expect(await db.notification.count({ where: { userId: participant.id } })).toBe(2);

    await saveCateringPlan(organizer, event.id, null, { meal: "LUNCH", servesAt: "2027-01-10T12:30", menu: "Mercimek çorbası, pilav", headcount: 60, estimatedCost: "4.500", vendor: "Kampüs yemekhanesi" });
    await saveCateringPlan(organizer, event.id, null, { meal: "SNACK", servesAt: "2027-01-10T16:00", menu: "Çay, simit", headcount: 60, estimatedCost: "900,50" });
    await expect(saveCateringPlan(organizer, event.id, null, { meal: "DINNER", servesAt: "", menu: "Makarna", headcount: 0 })).rejects.toThrow();
    const snack = await db.cateringPlan.findFirstOrThrow({ where: { meal: "SNACK" } });
    expect((await getResourcesAdmin(organizer, event.id)).plannedCost).toBe("5400.50");
    await saveCateringPlan(organizer, event.id, snack.id, { meal: "SNACK", servesAt: "2027-01-10T16:00", menu: "Çay, simit", headcount: 60, estimatedCost: "900,50", status: "CANCELLED", version: 0 });
    const r = await getResourcesAdmin(organizer, event.id);
    expect(r.plannedCost).toBe("4500.00");
    expect(r.catering[0].servesAt.toISOString()).toBe("2027-01-10T09:30:00.000Z");

    await expect(saveOrgTask(organizer, event.id, null, { title: "Afiş bastır", assigneeId: participant.id })).rejects.toThrow(/organizatör/);
    await expect(saveOrgTask(outsider, event.id, null, { title: "Afiş bastır" })).rejects.toThrow(/bulunamadı/);
    await saveOrgTask(organizer, event.id, null, { title: "Afiş bastır", assigneeId: coOrganizer.id, dueAt: "2027-01-05T17:00", priority: "HIGH" });
    expect(await db.notification.count({ where: { userId: coOrganizer.id } })).toBe(1);
    const task = (await getOrgTasks(organizer, event.id)).tasks[0];
    await setOrgTaskStatus(coOrganizer, task.id, { status: "DONE", version: 0 });
    await expect(setOrgTaskStatus(coOrganizer, task.id, { status: "TODO", version: 0 })).rejects.toThrow(/başka biri/);
    const done = await db.organizationTask.findUniqueOrThrow({ where: { id: task.id } });
    expect(done.completedAt).not.toBeNull();
    await setOrgTaskStatus(organizer, task.id, { status: "IN_PROGRESS", version: 1 });
    expect((await db.organizationTask.findUniqueOrThrow({ where: { id: task.id } })).completedAt).toBeNull();
  });
});
