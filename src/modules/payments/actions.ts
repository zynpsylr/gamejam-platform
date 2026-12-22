"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { reportDuration, reviewDuration, setInstructorRate, updatePaymentStatus } from "./service";

const id = (v: string) => z.uuid().parse(v);
const refresh = (eventId?: string) => { revalidatePath("/payments"); if (eventId) revalidatePath("/admin/events/" + eventId + "/payments"); };

export async function setInstructorRateAction(eventId: string, input: unknown) {
  return runAction(async () => { await setInstructorRate(await requireActor(), id(eventId), input); refresh(eventId); }, "Ücret tarifesi kaydedildi. Onaylanmış hakedişler değişmez.");
}
export async function reportDurationAction(trainingId: string, input: unknown) {
  return runAction(async () => { await reportDuration(await requireActor(), id(trainingId), input); revalidatePath("/trainings/" + trainingId); refresh(); }, "Gerçekleşen süre bildirildi; organizatör onayı bekleniyor.");
}
export async function reviewDurationAction(eventId: string, approvalId: string, input: unknown) {
  return runAction(async () => { await reviewDuration(await requireActor(), id(approvalId), input); refresh(eventId); }, "Süre bildirimi değerlendirildi.");
}
export async function updatePaymentStatusAction(eventId: string, paymentId: string, input: unknown) {
  return runAction(async () => { await updatePaymentStatus(await requireActor(), id(paymentId), input); refresh(eventId); }, "Hakediş durumu güncellendi.");
}
