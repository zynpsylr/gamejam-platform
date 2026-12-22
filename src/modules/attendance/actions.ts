"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { checkIn, closeQr, createSession, openQr, sendAttendanceWarnings, setManualAttendance } from "./service";

const id = (v: string) => z.uuid().parse(v);
const refresh = (trainingId: string) => { revalidatePath("/trainings/" + trainingId); revalidatePath("/trainings/" + trainingId + "/attendance"); };

export async function createSessionAction(trainingId: string, input: unknown) {
  return runAction(async () => { await createSession(await requireActor(), id(trainingId), input); refresh(trainingId); }, "Yoklama oturumu oluşturuldu.");
}
export async function openQrAction(trainingId: string, sessionId: string, input: unknown) {
  return runAction(async () => {
    const qr = await openQr(await requireActor(), id(sessionId), input);
    return { url: qr.url, svg: qr.svg, expiresAt: qr.expiresAt.toISOString() };
  });
}
export async function closeQrAction(trainingId: string, sessionId: string) {
  return runAction(async () => { await closeQr(await requireActor(), id(sessionId)); refresh(trainingId); }, "QR yoklama kapatıldı.");
}
export async function setManualAttendanceAction(trainingId: string, sessionId: string, input: unknown) {
  return runAction(async () => { await setManualAttendance(await requireActor(), id(sessionId), input); refresh(trainingId); }, "Yoklama kaydedildi.");
}
export async function checkInAction(token: string) {
  return runAction(async () => {
    const result = await checkIn(await requireActor(), token);
    revalidatePath("/trainings/" + result.trainingId);
    return result;
  });
}
export async function sendAttendanceWarningsAction(eventId: string) {
  return runAction(async () => {
    const { warned } = await sendAttendanceWarnings(await requireActor(), id(eventId));
    return { warned };
  }, "Uyarı e-postaları kuyruğa alındı (aynı gün içinde aynı kişiye tekrar gönderilmez).");
}
