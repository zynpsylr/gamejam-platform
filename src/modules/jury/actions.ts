"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { addDefaultCriteria, assignAllJury, castVote, publishResults, reopenEvaluation, saveAward, saveCriterion, saveEvaluation, setAssignment, setResultsScheduled, unpublishResults } from "./service";

const id = (v: string) => z.uuid().parse(v);
const admin = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/jury");

export async function saveCriterionAction(eventId: string, criterionId: string | null, input: unknown) {
  return runAction(async () => { await saveCriterion(await requireActor(), id(eventId), criterionId ? id(criterionId) : null, input); admin(eventId); }, criterionId ? "Ölçüt güncellendi." : "Ölçüt eklendi.");
}
export async function addDefaultCriteriaAction(eventId: string) {
  return runAction(async () => { await addDefaultCriteria(await requireActor(), id(eventId)); admin(eventId); }, "Önerilen ölçütler eklendi.");
}
export async function setAssignmentAction(eventId: string, input: unknown) {
  return runAction(async () => { await setAssignment(await requireActor(), id(eventId), input); admin(eventId); }, "Atama güncellendi.");
}
export async function assignAllJuryAction(eventId: string) {
  return runAction(async () => { const r = await assignAllJury(await requireActor(), id(eventId)); admin(eventId); return r; }, "Atamalar yapıldı; jüri üyelerine bildirim kuyruğa alındı.");
}
export async function saveEvaluationAction(assignmentId: string, input: unknown) {
  return runAction(async () => { const r = await saveEvaluation(await requireActor(), id(assignmentId), input); revalidatePath("/jury"); return r; }, "Değerlendirme kaydedildi.");
}
export async function reopenEvaluationAction(eventId: string, evaluationId: string, input: unknown) {
  return runAction(async () => { await reopenEvaluation(await requireActor(), id(evaluationId), input); admin(eventId); }, "Değerlendirme jüriye yeniden açıldı.");
}
export async function saveAwardAction(eventId: string, awardId: string | null, input: unknown) {
  return runAction(async () => { await saveAward(await requireActor(), id(eventId), awardId ? id(awardId) : null, input); admin(eventId); }, awardId ? "Ödül güncellendi." : "Ödül eklendi.");
}
export async function publishResultsAction(eventId: string) {
  return runAction(async () => { await publishResults(await requireActor(), id(eventId)); admin(eventId); revalidatePath("/events"); }, "Sonuçlar yayınlandı; takımlara bildirim kuyruğa alındı.");
}
export async function setResultsScheduledAction(eventId: string, scheduled: boolean) {
  return runAction(async () => { await setResultsScheduled(await requireActor(), id(eventId), z.boolean().parse(scheduled)); admin(eventId); }, scheduled ? "Sonuçlar açıklama tarihinde kendiliğinden yayınlanacak." : "Zamanlanmış yayın iptal edildi.");
}
export async function unpublishResultsAction(eventId: string, input: unknown) {
  return runAction(async () => { await unpublishResults(await requireActor(), id(eventId), input); admin(eventId); }, "Sonuç yayını geri alındı.");
}
export async function castVoteAction(gameId: string) {
  return runAction(async () => { await castVote(await requireActor(), id(gameId)); revalidatePath("/games/" + gameId); }, "Oyunuz kaydedildi.");
}
