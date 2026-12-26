"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { receiveUploads } from "@/modules/direct-uploads/service";
import { addComment, hideComment, moderateMedia, removeTag, removeTeamTag, reportContent, resolveReport, saveAlbum, tagTeam, tagUser, toggleLike, uploadMedia } from "./service";

const id = (v: string) => z.uuid().parse(v);
const item = (itemId: string) => revalidatePath("/gallery/" + itemId);

export async function saveAlbumAction(eventId: string, albumId: string | null, input: unknown) {
  return runAction(async () => { await saveAlbum(await requireActor(), id(eventId), albumId ? id(albumId) : null, input); revalidatePath("/admin/events/" + eventId + "/media"); }, albumId ? "Albüm güncellendi." : "Albüm oluşturuldu.");
}
export async function uploadMediaAction(raw: FormData) {
  return runAction(async () => {
    const actor = await requireActor();
    const form = await receiveUploads(raw, "image");
    const file = form.get("image");
    const r = await uploadMedia(actor, id(String(form.get("eventId") ?? "")), file instanceof File && file.size > 0 ? file : null, {
      albumId: form.get("albumId") ?? "", caption: form.get("caption") ?? "", visibility: form.get("visibility") ?? "PUBLIC", videoUrl: form.get("videoUrl") ?? "", showOnWall: form.get("showOnWall") === "on",
    });
    revalidatePath("/media");
    return { status: r.status };
  }, "İçerik yüklendi.");
}
export async function moderateMediaAction(eventId: string, itemId: string, input: unknown) {
  return runAction(async () => { await moderateMedia(await requireActor(), id(itemId), input); revalidatePath("/admin/events/" + eventId + "/media"); revalidatePath("/gallery"); }, "İçerik güncellendi.");
}
export async function toggleLikeAction(itemId: string) {
  return runAction(async () => { const r = await toggleLike(await requireActor(), id(itemId)); item(itemId); return r; });
}
export async function addCommentAction(itemId: string, input: unknown) {
  return runAction(async () => { await addComment(await requireActor(), id(itemId), input); item(itemId); }, "Yorum eklendi.");
}
export async function hideCommentAction(itemId: string, commentId: string) {
  return runAction(async () => { await hideComment(await requireActor(), id(commentId)); item(itemId); }, "Yorum gizlendi.");
}
export async function tagUserAction(itemId: string, input: unknown) {
  return runAction(async () => { await tagUser(await requireActor(), id(itemId), z.object({ userId: z.uuid("Kişi seçin.") }).parse(input).userId); item(itemId); }, "Etiket eklendi.");
}
export async function removeTagAction(itemId: string, userId: string) {
  return runAction(async () => { await removeTag(await requireActor(), id(itemId), id(userId)); item(itemId); }, "Etiket kaldırıldı.");
}
export async function tagTeamAction(itemId: string, input: unknown) {
  return runAction(async () => { await tagTeam(await requireActor(), id(itemId), z.object({ teamId: z.uuid("Takım seçin.") }).parse(input).teamId); item(itemId); }, "Takım etiketlendi.");
}
export async function removeTeamTagAction(itemId: string, teamId: string) {
  return runAction(async () => { await removeTeamTag(await requireActor(), id(itemId), id(teamId)); item(itemId); }, "Etiket kaldırıldı.");
}
export async function reportContentAction(itemId: string, input: unknown) {
  return runAction(async () => { await reportContent(await requireActor(), id(itemId), input); }, "Bildiriminiz organizatöre iletildi.");
}
export async function resolveReportAction(eventId: string, reportId: string, input: unknown) {
  return runAction(async () => { await resolveReport(await requireActor(), id(reportId), input); revalidatePath("/admin/events/" + eventId + "/media"); }, "Bildirim sonuçlandırıldı.");
}
