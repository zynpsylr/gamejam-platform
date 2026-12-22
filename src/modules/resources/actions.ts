"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { allocateEquipment, returnEquipment, saveCateringPlan, saveEquipment, saveOrgTask, setOrgTaskStatus, setWorkspace } from "./service";

const id = (v: string) => z.uuid().parse(v);
const resources = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/resources");
const tasks = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/tasks");

export async function saveEquipmentAction(equipmentId: string | null, input: unknown) {
  return runAction(async () => { await saveEquipment(await requireActor(), equipmentId ? id(equipmentId) : null, input); revalidatePath("/admin/inventory"); }, "Ekipman kaydedildi.");
}
export async function allocateEquipmentAction(eventId: string, input: unknown) {
  return runAction(async () => { await allocateEquipment(await requireActor(), id(eventId), input); resources(eventId); }, "Ekipman tahsis edildi.");
}
export async function returnEquipmentAction(eventId: string, allocationId: string) {
  return runAction(async () => { await returnEquipment(await requireActor(), id(allocationId)); resources(eventId); }, "İade alındı.");
}
export async function setWorkspaceAction(eventId: string, input: unknown) {
  return runAction(async () => { await setWorkspace(await requireActor(), id(eventId), input); resources(eventId); }, "Çalışma alanı kaydedildi; takıma bildirildi.");
}
export async function saveCateringPlanAction(eventId: string, planId: string | null, input: unknown) {
  return runAction(async () => { await saveCateringPlan(await requireActor(), id(eventId), planId ? id(planId) : null, input); resources(eventId); }, "İkram planı kaydedildi.");
}
export async function saveOrgTaskAction(eventId: string, taskId: string | null, input: unknown) {
  return runAction(async () => { await saveOrgTask(await requireActor(), id(eventId), taskId ? id(taskId) : null, input); tasks(eventId); }, "Görev kaydedildi.");
}
export async function setOrgTaskStatusAction(eventId: string, taskId: string, input: unknown) {
  return runAction(async () => { await setOrgTaskStatus(await requireActor(), id(taskId), input); tasks(eventId); }, "Görev güncellendi.");
}
