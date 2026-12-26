"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasImage, imageOrRemoval, runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { PHASE_ORDER } from "@/config/events";
import { receiveUploads } from "@/modules/direct-uploads/service";
import * as service from "@/modules/events/service";

const id = z.uuid();
const publishStatus = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
const phase = z.enum(PHASE_ORDER);

const refresh = (eventId: string) => revalidatePath(`/admin/events/${eventId}`);

export async function createEventAction(input: unknown) {
  const result = await runAction(async () => {
    const actor = await requireActor();
    return service.createEvent(actor, input);
  });
  if (result.ok) redirect(`/admin/events/${result.data.id}`);
  return result;
}

export async function updateEventGeneralAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateEventGeneral(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Genel bilgiler kaydedildi.");
}

export async function updateEventDatesAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateEventDates(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Tarihler kaydedildi.");
}

export async function updateEventSettingsAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateEventSettings(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Ayarlar kaydedildi.");
}

export async function updateEventThemeAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateEventTheme(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Tema kaydedildi.");
}

export async function updateEventThemeImageAction(eventId: string, field: string, form: FormData) {
  return runAction(async () => {
    const result = await service.updateEventThemeImage(await requireActor(), id.parse(eventId), field, imageOrRemoval(await receiveUploads(form, "image")));
    refresh(eventId);
    return result;
  }, hasImage(form) ? "Görsel yüklendi." : "Görsel kaldırıldı.");
}

export async function changePublishStatusAction(eventId: string, to: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    const result = await service.changePublishStatus(actor, id.parse(eventId), publishStatus.parse(to));
    refresh(eventId);
    return result;
  }, "Yayın durumu güncellendi.");
}

export async function changePhaseAction(eventId: string, to: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    const result = await service.changePhase(actor, id.parse(eventId), phase.parse(to));
    refresh(eventId);
    return result;
  }, "Aşama güncellendi.");
}

export async function addFaqAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.addFaq(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Soru eklendi.");
}

export async function updateFaqAction(eventId: string, faqId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateFaq(actor, id.parse(faqId), input);
    refresh(eventId);
  }, "Soru güncellendi.");
}

export async function deleteFaqAction(eventId: string, faqId: string) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.deleteFaq(actor, id.parse(faqId));
    refresh(eventId);
  }, "Soru silindi.");
}

export async function addMemberAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.addMember(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Ekip üyesi eklendi.");
}

export async function setMemberVisibilityAction(eventId: string, membershipId: string, isPublic: boolean) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.setMemberVisibility(actor, id.parse(membershipId), { isPublic });
    refresh(eventId);
  }, isPublic ? "Ana sayfada gösterilecek." : "Ana sayfadan kaldırıldı.");
}

export async function removeMemberAction(eventId: string, membershipId: string) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.removeMember(actor, id.parse(membershipId));
    refresh(eventId);
  }, "Atama kaldırıldı.");
}

export async function updateEventScheduleAction(eventId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateEventSchedule(actor, id.parse(eventId), input);
    refresh(eventId);
  }, "Etkinlik takvimi kaydedildi.");
}
