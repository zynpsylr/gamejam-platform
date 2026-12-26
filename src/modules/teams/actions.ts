"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasImage, imageOrRemoval, runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { receiveUploads } from "@/modules/direct-uploads/service";
import { changeMember, finalizeTeams, previewTeams, publishTeams, saveTeamRules, updateTeamLogo, updateTeamProfile } from "./service";
import { addDefaultCreativeFields, saveCreativeField, saveMyCreativeInputs } from "@/modules/creative/service";

const id = (v: string) => z.uuid().parse(v);
const admin = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/teams");

export async function saveTeamRulesAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveTeamRules(await requireActor(), id(eventId), input); admin(eventId); }, "Takım kuralları kaydedildi.");
}
export async function previewTeamsAction(eventId: string) {
  return runAction(async () => { await previewTeams(await requireActor(), id(eventId)); admin(eventId); }, "Ön izleme oluşturuldu. Kesinleştirmeden önce inceleyin.");
}
export async function finalizeTeamsAction(eventId: string, generationId: string) {
  return runAction(async () => { const n = await finalizeTeams(await requireActor(), id(generationId)); admin(eventId); return { teams: n }; }, "Takımlar kesinleştirildi. Yayınlayana kadar katılımcılar göremez.");
}
export async function publishTeamsAction(eventId: string) {
  return runAction(async () => { await publishTeams(await requireActor(), id(eventId)); admin(eventId); revalidatePath("/team"); }, "Takımlar yayınlandı; üyelere e-posta kuyruğa alındı.");
}
export async function changeMemberAction(eventId: string, input: unknown) {
  return runAction(async () => { await changeMember(await requireActor(), id(eventId), input); admin(eventId); revalidatePath("/team"); }, "Takım üyeliği güncellendi.");
}
export async function updateTeamProfileAction(teamId: string, input: unknown) {
  return runAction(async () => { await updateTeamProfile(await requireActor(), id(teamId), input); revalidatePath("/team"); }, "Takım profili kaydedildi.");
}
export async function updateTeamLogoAction(teamId: string, form: FormData) {
  return runAction(async () => { const r = await updateTeamLogo(await requireActor(), id(teamId), imageOrRemoval(await receiveUploads(form, "image"))); revalidatePath("/team/" + teamId); return r; }, hasImage(form) ? "Takım logosu güncellendi." : "Takım logosu kaldırıldı.");
}
export async function saveCreativeFieldAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveCreativeField(await requireActor(), id(eventId), input); admin(eventId); }, "Alan kaydedildi.");
}
export async function addDefaultCreativeFieldsAction(eventId: string) {
  return runAction(async () => { await addDefaultCreativeFields(await requireActor(), id(eventId)); admin(eventId); }, "Varsayılan alanlar eklendi: iki kavram, iki renk, bir cümle.");
}
export async function saveMyCreativeInputsAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveMyCreativeInputs(await requireActor(), id(eventId), input); revalidatePath("/team"); }, "Yaratıcı girdilerin kaydedildi. Son tarihe kadar değiştirebilirsin.");
}
