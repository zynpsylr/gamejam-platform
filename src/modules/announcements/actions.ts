"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { archiveAnnouncement, markAllNotificationsRead, markNotificationRead, publishAnnouncementNow, resetEmailTemplate, retryFailedEmails, saveAnnouncement, saveEmailTemplate } from "./service";

const id = (v: string) => z.uuid().parse(v);
const admin = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/announcements");

export async function saveAnnouncementAction(eventId: string, announcementId: string | null, input: unknown) {
  return runAction(async () => { await saveAnnouncement(await requireActor(), id(eventId), announcementId ? id(announcementId) : null, input); admin(eventId); }, "Duyuru kaydedildi.");
}
export async function publishAnnouncementAction(eventId: string, announcementId: string) {
  return runAction(async () => { const r = await publishAnnouncementNow(await requireActor(), id(announcementId)); admin(eventId); return r; }, "Duyuru yayınlandı; hedef kitleye bildirim gönderildi.");
}
export async function archiveAnnouncementAction(eventId: string, announcementId: string) {
  return runAction(async () => { await archiveAnnouncement(await requireActor(), id(announcementId)); admin(eventId); }, "Duyuru arşivlendi.");
}
export async function markNotificationReadAction(notificationId: string) {
  return runAction(async () => { await markNotificationRead(await requireActor(), id(notificationId)); revalidatePath("/notifications"); });
}
export async function markAllNotificationsReadAction() {
  return runAction(async () => { await markAllNotificationsRead(await requireActor()); revalidatePath("/notifications"); }, "Tüm bildirimler okundu olarak işaretlendi.");
}
export async function saveEmailTemplateAction(input: unknown) {
  return runAction(async () => { await saveEmailTemplate(await requireActor(), input); revalidatePath("/admin/email-templates"); }, "Şablon kaydedildi.");
}
export async function resetEmailTemplateAction(key: string) {
  return runAction(async () => { await resetEmailTemplate(await requireActor(), key); revalidatePath("/admin/email-templates"); }, "Şablon varsayılana döndü.");
}
export async function retryFailedEmailsAction() {
  return runAction(async () => { const r = await retryFailedEmails(await requireActor()); revalidatePath("/admin/email-templates"); return r; }, "Başarısız e-postalar yeniden kuyruğa alındı.");
}
