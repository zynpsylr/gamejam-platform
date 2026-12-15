"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { accessCookieName, publicApplicationEvent } from "@/modules/applications/access";
import { inviteFromWaitlist, publishRankedResults, respondToAdmission, saveAdmissionRules, saveCriterion, saveReview, setManualDecision } from "./service";

const id = (value: string) => z.uuid().parse(value);
const refresh = (eventId: string, applicationId?: string) => {
  revalidatePath("/admin/events/" + eventId + "/applications", "layout");
  if (applicationId) revalidatePath("/admin/events/" + eventId + "/applications/" + applicationId);
};

export async function saveCriterionAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveCriterion(await requireActor(), id(eventId), input); refresh(eventId); }, "Kriter kaydedildi.");
}
export async function saveAdmissionRulesAction(eventId: string, input: unknown) {
  return runAction(async () => { await saveAdmissionRules(await requireActor(), id(eventId), input); refresh(eventId); }, "Öncelik ve davet kuralları kaydedildi.");
}
export async function saveReviewAction(eventId: string, applicationId: string, input: unknown) {
  return runAction(async () => { await saveReview(await requireActor(), id(eventId), id(applicationId), input); refresh(eventId, applicationId); }, "Değerlendirmen kaydedildi.");
}
export async function setManualDecisionAction(eventId: string, applicationId: string, input: unknown) {
  return runAction(async () => { await setManualDecision(await requireActor(), id(eventId), id(applicationId), input); refresh(eventId, applicationId); }, "Manuel karar kaydedildi.");
}
export async function publishRankedResultsAction(eventId: string) {
  const result = await runAction(async () => publishRankedResults(await requireActor(), id(eventId)));
  if (result.ok) refresh(eventId);
  return result.ok ? { ...result, message: `Sonuçlar yayınlandı: ${result.data.ACCEPTED} asil, ${result.data.WAITLISTED} yedek, ${result.data.REJECTED} ret. Bildirimler kuyruğa alındı.` } : result;
}
export async function inviteFromWaitlistAction(eventId: string, category: string) {
  const result = await runAction(async () => inviteFromWaitlist(await requireActor(), id(eventId), category));
  if (result.ok) refresh(eventId);
  return result.ok ? { ...result, message: result.data.fullName + " yedek listeden davet edildi." } : result;
}
export async function respondToAdmissionAction(slug: string, decision: "confirm" | "decline") {
  // Sayfa yenilenmez: aday sonucu ve hesap bilgisini bildirimde görür; sonraki ziyarette kalıcı durum gösterilir.
  return runAction(async () => {
    const event = await publicApplicationEvent(slug);
    return respondToAdmission(slug, (await cookies()).get(accessCookieName(event.id))?.value, decision);
  });
}
