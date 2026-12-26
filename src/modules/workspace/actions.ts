"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { addDevlog, closeSupport, createSupportRequest, hideDevlog, replySupport, saveTask } from "./service";
import { extendCompetition, saveCompetition } from "@/modules/competition/service";

const id = (v: string) => z.uuid().parse(v);
const team = (teamId: string) => { revalidatePath("/team/" + teamId); revalidatePath("/support"); };

export async function saveTaskAction(teamId: string, taskId: string | null, input: unknown) {
  return runAction(async () => { await saveTask(await requireActor(), id(teamId), taskId ? id(taskId) : null, input); team(teamId); }, taskId ? "Görev güncellendi." : "Görev eklendi.");
}
export async function addDevlogAction(teamId: string, input: unknown) {
  return runAction(async () => { await addDevlog(await requireActor(), id(teamId), input); team(teamId); }, "Devlog paylaşıldı.");
}
export async function hideDevlogAction(teamId: string, devlogId: string) {
  return runAction(async () => { await hideDevlog(await requireActor(), id(devlogId)); team(teamId); }, "Devlog gizlendi.");
}
export async function createSupportRequestAction(teamId: string, input: unknown) {
  return runAction(async () => { await createSupportRequest(await requireActor(), id(teamId), input); team(teamId); }, "Destek talebi gönderildi; eğitmene bildirim kuyruğa alındı.");
}
export async function replySupportAction(teamId: string, requestId: string, input: unknown) {
  return runAction(async () => { await replySupport(await requireActor(), id(requestId), input); team(teamId); }, "Yanıt eklendi.");
}
export async function closeSupportAction(teamId: string, requestId: string) {
  return runAction(async () => { await closeSupport(await requireActor(), id(requestId)); team(teamId); }, "Talep kapatıldı.");
}
export async function saveCompetitionAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveCompetition(await requireActor(), id(eventId), input); revalidatePath("/admin/events/" + eventId + "/competition"); }, "Yarışma ayarları kaydedildi.");
}
export async function extendCompetitionAction(eventId: string, input: unknown) {
  return runAction(async () => { await extendCompetition(await requireActor(), id(eventId), input); revalidatePath("/admin/events/" + eventId + "/competition"); }, "Süre uzatıldı; katılımcılara bildirim kuyruğa alındı.");
}
