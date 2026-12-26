"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ValidationError } from "@/lib/errors";
import { receiveUploads } from "@/modules/direct-uploads/service";
import { accessCookieName, openTrackingLink, publicApplicationEvent, requestTrackingLink, revokeApplicationAccess } from "./access";
import { submitApplication, reviewStudentStatus, publishApplicationResult } from "./service";
import { saveApplicationSettings, saveApplicationField, saveAcademicCatalog } from "./settings";

async function setSessionCookie(event: { id: string; slug: string }, session: { token: string; expires: Date }) {
  (await cookies()).set(accessCookieName(event.id), session.token, { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/events/" + event.slug, expires: session.expires });
}
export async function requestTrackingLinkAction(slug: string, email: string) {
  return runAction(async () => { await requestTrackingLink(slug, email); });
}
export async function openTrackingLinkAction(slug: string, token: string) {
  const result = await runAction(async () => {
    const { event, session } = await openTrackingLink(slug, token);
    await setSessionCookie(event, session);
  });
  if (result.ok) redirect("/events/" + slug + "/apply");
  return result;
}
export async function submitApplicationAction(slug: string, raw: FormData) {
  const result = await runAction(async () => {
    const formData = await receiveUploads(raw, "transcript");
    const event = await publicApplicationEvent(slug);
    const token = (await cookies()).get(accessCookieName(event.id))?.value;
    let answers;
    try { answers = JSON.parse(String(formData.get("answers") ?? "{}")); } catch { throw new ValidationError("Dinamik alanlar okunamadı."); }
    const transcript = formData.get("transcript");
    // Son değer, uygulamanın önündeki ters vekilin eklediği adrestir; öncekileri istemci uydurabilir (docs/DEPLOYMENT.md).
    const clientIp = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim();
    const saved = await submitApplication(slug, token, { ...Object.fromEntries(formData), answers }, transcript instanceof File ? transcript : undefined, clientIp);
    if (saved.session) await setSessionCookie(event, saved.session);
    return { id: saved.id, version: saved.version };
  });
  if (result.ok) revalidatePath("/events/" + slug + "/apply");
  return result;
}
export async function leaveApplicationAction(slug: string) {
  const event = await publicApplicationEvent(slug);
  await revokeApplicationAccess(event.id, (await cookies()).get(accessCookieName(event.id))?.value);
  (await cookies()).set(accessCookieName(event.id), "", { httpOnly: true, sameSite: "lax", path: "/events/" + event.slug, maxAge: 0 });
  redirect("/events/" + slug + "/apply");
}
export async function saveApplicationSettingsAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveApplicationSettings(await requireActor(), z.uuid().parse(eventId), input); revalidatePath("/"); revalidatePath("/admin/events/" + eventId + "/applications"); }, "Başvuru ayarları kaydedildi.");
}
export async function saveApplicationFieldAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveApplicationField(await requireActor(), z.uuid().parse(eventId), input); revalidatePath("/admin/events/" + eventId + "/applications"); }, "Form alanı kaydedildi.");
}
export async function saveAcademicCatalogAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveAcademicCatalog(await requireActor(), input); revalidatePath("/admin/events/" + z.uuid().parse(eventId) + "/applications"); }, "Akademik liste kaydedildi.");
}
export async function reviewStudentStatusAction(eventId: string, applicationId: string, input: unknown) {
  return runAction(async () => { await reviewStudentStatus(await requireActor(), z.uuid().parse(eventId), z.uuid().parse(applicationId), input); revalidatePath("/admin/events/" + eventId + "/applications"); }, "Öğrencilik kontrolü kaydedildi.");
}
export async function publishApplicationResultAction(eventId: string, applicationId: string, input: unknown) {
  return runAction(async () => { await publishApplicationResult(await requireActor(), z.uuid().parse(eventId), z.uuid().parse(applicationId), input); revalidatePath("/admin/events/" + eventId + "/applications"); }, "Başvuru sonucu yayınlandı ve bildirim kuyruğa alındı.");
}
