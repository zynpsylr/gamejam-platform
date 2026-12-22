"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { addDefaultTemplates, issueCertificates, revokeCertificate, saveTemplate } from "./service";

const id = (v: string) => z.uuid().parse(v);
const admin = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/certificates");

export async function saveTemplateAction(eventId: string, templateId: string | null, input: unknown) {
  return runAction(async () => { await saveTemplate(await requireActor(), id(eventId), templateId ? id(templateId) : null, input); admin(eventId); }, "Şablon kaydedildi.");
}
export async function addDefaultTemplatesAction(eventId: string) {
  return runAction(async () => { await addDefaultTemplates(await requireActor(), id(eventId)); admin(eventId); }, "Önerilen şablonlar eklendi.");
}
export async function issueCertificatesAction(eventId: string, templateId: string) {
  return runAction(async () => { const r = await issueCertificates(await requireActor(), id(templateId)); admin(eventId); return r; }, "Sertifikalar verildi; kişilere bildirim gönderildi.");
}
export async function revokeCertificateAction(eventId: string, certificateId: string, input: unknown) {
  return runAction(async () => { await revokeCertificate(await requireActor(), id(certificateId), input); admin(eventId); }, "Sertifika iptal edildi.");
}
