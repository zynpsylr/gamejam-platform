"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formFile, runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { receiveUploads } from "@/modules/direct-uploads/service";
import { addMaterial, answerQuestion, askQuestion, cancelTraining, completeTraining, createTraining, hideQuestion, saveFeedback, setMaterialActive, updateTraining } from "./service";

const id = (v: string) => z.uuid().parse(v);
const refresh = (trainingId?: string, eventId?: string) => {
  revalidatePath("/trainings");
  if (trainingId) revalidatePath("/trainings/" + trainingId);
  if (eventId) revalidatePath("/admin/events/" + eventId + "/trainings", "layout");
};

export async function createTrainingAction(eventId: string, input: unknown) {
  return runAction(async () => { const t = await createTraining(await requireActor(), id(eventId), input); refresh(t.id, eventId); return { id: t.id }; }, "Eğitim oluşturuldu.");
}
export async function updateTrainingAction(eventId: string, trainingId: string, input: unknown) {
  return runAction(async () => { await updateTraining(await requireActor(), id(trainingId), input); refresh(trainingId, eventId); }, "Eğitim güncellendi; program değiştiyse katılımcılara bildirim kuyruğa alındı.");
}
export async function cancelTrainingAction(eventId: string, trainingId: string, reason: string) {
  return runAction(async () => { await cancelTraining(await requireActor(), id(trainingId), reason); refresh(trainingId, eventId); }, "Eğitim iptal edildi ve bildirim kuyruğa alındı.");
}
export async function completeTrainingAction(trainingId: string) {
  return runAction(async () => { await completeTraining(await requireActor(), id(trainingId)); refresh(trainingId); }, "Eğitim tamamlandı olarak işaretlendi.");
}
export async function addMaterialAction(trainingId: string, raw: FormData) {
  return runAction(async () => { const actor = await requireActor(); const form = await receiveUploads(raw, "material"); await addMaterial(actor, id(trainingId), { title: form.get("title") ?? "", url: form.get("url") ?? "" }, formFile(form, "file")); refresh(trainingId); }, "Materyal eklendi.");
}
export async function setMaterialActiveAction(trainingId: string, materialId: string, active: boolean) {
  return runAction(async () => { await setMaterialActive(await requireActor(), id(materialId), active); refresh(trainingId); });
}
export async function askQuestionAction(trainingId: string, input: unknown) {
  return runAction(async () => { await askQuestion(await requireActor(), id(trainingId), input); refresh(trainingId); }, "Sorun eklendi.");
}
export async function answerQuestionAction(trainingId: string, questionId: string, input: unknown) {
  return runAction(async () => { await answerQuestion(await requireActor(), id(questionId), input); refresh(trainingId); }, "Yanıt eklendi.");
}
export async function hideQuestionAction(trainingId: string, questionId: string) {
  return runAction(async () => { await hideQuestion(await requireActor(), id(questionId)); refresh(trainingId); });
}
export async function saveFeedbackAction(trainingId: string, input: unknown) {
  return runAction(async () => { await saveFeedback(await requireActor(), id(trainingId), input); refresh(trainingId); }, "Değerlendirmen kaydedildi. Teşekkürler!");
}
