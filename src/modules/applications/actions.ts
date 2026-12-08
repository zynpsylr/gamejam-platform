"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { ValidationError } from "@/lib/errors";
import { accessCookieName, publicApplicationEvent, requestApplicationAccess, verifyApplicationAccess, revokeApplicationAccess } from "./access";
import { submitApplication, reviewStudentStatus, publishApplicationResult } from "./service";
import { saveApplicationSettings, saveApplicationField, saveAcademicCatalog } from "./settings";
import { beginApplication, pendingCookieName, confirmApplicationCode, resendApplicationCode } from "./pending";
import { getApplicationPage } from "./queries";

export async function requestApplicationAccessAction(slug: string, email: string) {
  return runAction(async () => { await requestApplicationAccess(slug, email); });
}
export async function verifyApplicationAccessAction(slug: string, token: string) {
  const result = await runAction(async () => {
    const verified = await verifyApplicationAccess(slug, token);
    (await cookies()).set(accessCookieName(verified.event.id), verified.sessionToken, { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/events/" + verified.event.slug, expires: verified.expires });
  });
  if (result.ok) redirect("/events/" + slug + "/apply");
  return result;
}
export async function submitApplicationAction(slug: string, formData: FormData) {
  const result = await runAction(async () => {
    const event = await publicApplicationEvent(slug);
    const token = (await cookies()).get(accessCookieName(event.id))?.value;
    let answers;
    try { answers = JSON.parse(String(formData.get("answers") ?? "{}")); } catch { throw new ValidationError("Dinamik alanlar okunamadı."); }
    const transcript = formData.get("transcript");
    const input = { ...Object.fromEntries(formData), answers };
    const own = await getApplicationPage(slug, token);
    if (own.application) return { ...(await submitApplication(slug, token, input, transcript instanceof File ? transcript : undefined)), pending: false };
    const jar = await cookies();
    const started = await beginApplication(slug, input, transcript instanceof File ? transcript : undefined, jar.get(pendingCookieName(event.id))?.value);
    jar.set(pendingCookieName(event.id), started.token, { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax", path: "/events/" + slug, expires: started.expires });
    return { pending: true };
  });
  if (result.ok) revalidatePath("/events/" + slug + "/apply");
  return result;
}
export async function confirmApplicationCodeAction(slug: string, code: string) {
  const result = await runAction(async () => {
    const event = await publicApplicationEvent(slug); const jar = await cookies();
    const confirmed = await confirmApplicationCode(slug, jar.get(pendingCookieName(event.id))?.value, code);
    const options = { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "lax" as const, path: "/events/" + slug };
    jar.set(accessCookieName(event.id), confirmed.sessionToken, { ...options, expires: confirmed.expires });
    jar.set(pendingCookieName(event.id), "", { ...options, maxAge: 0 });
    return { id: confirmed.id };
  });
  if (result.ok) revalidatePath("/events/" + slug + "/apply");
  return result;
}
export async function resendApplicationCodeAction(slug: string) {
  return runAction(async () => {
    const event = await publicApplicationEvent(slug);
    await resendApplicationCode(slug, (await cookies()).get(pendingCookieName(event.id))?.value);
    revalidatePath("/events/" + slug + "/apply");
  });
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
