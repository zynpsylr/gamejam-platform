"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { ValidationError } from "@/lib/errors";
import { receiveUploads } from "@/modules/direct-uploads/service";
import { addLinkVersion, addScreenshot, overrideFinalVersion, removeScreenshot, reviewPublication, saveGameInfo, saveGameRoles, setGameCover, submitFinalVersion } from "./service";

const id = (v: string) => z.uuid().parse(v);
const teamPaths = (teamId: string) => { revalidatePath("/team/" + teamId + "/game"); revalidatePath("/team/" + teamId); };
async function imageFrom(raw: FormData) {
  const file = (await receiveUploads(raw, "image")).get("image");
  if (!(file instanceof File) || file.size === 0) throw new ValidationError("Bir görsel seçin.", { image: ["Bir görsel seçin."] });
  return file;
}

export async function saveGameInfoAction(teamId: string, input: unknown) {
  return runAction(async () => { await saveGameInfo(await requireActor(), id(teamId), input); teamPaths(teamId); }, "Oyun bilgileri kaydedildi.");
}
export async function saveGameRolesAction(teamId: string, input: unknown) {
  return runAction(async () => { await saveGameRoles(await requireActor(), id(teamId), input); teamPaths(teamId); }, "Ekip görevleri kaydedildi.");
}
export async function addLinkVersionAction(teamId: string, input: unknown) {
  return runAction(async () => { await addLinkVersion(await requireActor(), id(teamId), input); teamPaths(teamId); }, "Bağlantı yeni sürüm olarak eklendi. Kontrol ettikten sonra nihai teslim olarak seçin.");
}
export async function submitFinalVersionAction(teamId: string, input: unknown) {
  return runAction(async () => { await submitFinalVersion(await requireActor(), id(teamId), input); teamPaths(teamId); }, "Nihai teslim kaydedildi; takıma bildirim kuyruğa alındı.");
}
export async function setGameCoverAction(teamId: string, form: FormData) {
  return runAction(async () => { await setGameCover(await requireActor(), id(teamId), await imageFrom(form)); teamPaths(teamId); }, "Kapak görseli güncellendi.");
}
export async function addScreenshotAction(teamId: string, form: FormData) {
  return runAction(async () => { await addScreenshot(await requireActor(), id(teamId), await imageFrom(form), { caption: form.get("caption") ?? "" }); teamPaths(teamId); }, "Ekran görüntüsü eklendi.");
}
export async function removeScreenshotAction(teamId: string, screenshotId: string) {
  return runAction(async () => { await removeScreenshot(await requireActor(), id(teamId), id(screenshotId)); teamPaths(teamId); }, "Ekran görüntüsü kaldırıldı.");
}
export async function reviewPublicationAction(eventId: string, gameId: string, input: unknown) {
  return runAction(async () => { await reviewPublication(await requireActor(), id(gameId), input); revalidatePath("/admin/events/" + eventId + "/games"); revalidatePath("/games"); }, "Yayın durumu güncellendi.");
}
export async function overrideFinalVersionAction(eventId: string, gameId: string, input: unknown) {
  return runAction(async () => { await overrideFinalVersion(await requireActor(), id(gameId), input); revalidatePath("/admin/events/" + eventId + "/games"); }, "Nihai sürüm değiştirildi ve kayda geçirildi.");
}
