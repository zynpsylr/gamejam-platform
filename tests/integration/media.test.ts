import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { addComment, hideComment, moderateMedia, removeTag, reportContent, resolveReport, saveAlbum, tagUser, toggleLike, uploadMedia } from "@/modules/media/service";
import { getMediaAdmin, getMediaFile, getMediaItem, getPublicGallery, getWall } from "@/modules/media/queries";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;
const photo = async () => new File([await sharp({ create: { width: 80, height: 60, channels: 3, background: "#aa3355" } }).jpeg().withMetadata().toBuffer()], "foto.jpg", { type: "image/jpeg" });

async function setup() {
  const now = Date.now();
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "COMPETITION", applicationOpensAt: new Date(now - 40 * 24 * H), applicationClosesAt: new Date(now - 30 * 24 * H), startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now + 10 * 24 * H) });
  const [organizer, a, b, outsider] = await Promise.all(Array.from({ length: 4 }, () => createActor()));
  await db.eventMembership.createMany({ data: [{ eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: a.id, role: "PARTICIPANT" }, { eventId: event.id, userId: b.id, role: "PARTICIPANT" }] });
  return { event, organizer, a, b, outsider };
}

describe("medya ve galeri", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset(); });

  it("katılımcı paylaşımı onay bekler; onaylanınca galeride ve duvarda; dışarıdaki yükleyemez; üyelere özel içerik gizli kalır", async () => {
    const { event, organizer, a, outsider } = await setup();
    await expect(uploadMedia(outsider, event.id, await photo(), { visibility: "PUBLIC" })).rejects.toThrow(/bulunamadı/);
    await expect(uploadMedia(a, event.id, null, { visibility: "PUBLIC" })).rejects.toThrow(/fotoğraf seçin/);
    await expect(uploadMedia(a, event.id, null, { visibility: "PUBLIC", videoUrl: "https://evil.example/v" })).rejects.toThrow();
    const item = await uploadMedia(a, event.id, await photo(), { visibility: "PUBLIC", caption: "Jam gecesi" });
    expect(item.status).toBe("PENDING");
    await expect(getMediaItem(null, item.id)).rejects.toThrow(/bulunamadı/);
    await expect(getMediaItem(outsider, item.id)).rejects.toThrow(/bulunamadı/);
    await expect(getMediaFile(outsider, item.id)).rejects.toThrow(/bulunamadı/);
    expect((await getMediaItem(a, item.id)).canInteract).toBe(false);
    expect((await getMediaAdmin(organizer, event.id)).pending).toHaveLength(1);
    await expect(moderateMedia(a, item.id, { status: "APPROVED", showOnWall: true })).rejects.toThrow(/bulunamadı/);
    await moderateMedia(organizer, item.id, { status: "APPROVED", showOnWall: true });
    expect((await getPublicGallery({})).items.map((i) => i.id)).toEqual([item.id]);
    expect((await getWall(event.slug)).items).toHaveLength(1);
    expect((await getMediaFile(null, item.id)).isPublic).toBe(true);
    const meta = await sharp((await getMediaFile(null, item.id)).bytes).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(await db.notification.count({ where: { userId: a.id } })).toBe(1);

    const video = await uploadMedia(organizer, event.id, null, { visibility: "MEMBERS", videoUrl: "https://youtu.be/abcdef12345" });
    expect(video.status).toBe("APPROVED");
    await expect(getMediaItem(null, video.id)).rejects.toThrow(/bulunamadı/);
    await expect(getMediaItem(outsider, video.id)).rejects.toThrow(/bulunamadı/);
    expect((await getPublicGallery({})).items).toHaveLength(1);
    const album = await saveAlbum(organizer, event.id, null, { title: "Kulis", visibility: "MEMBERS" });
    const inAlbum = await uploadMedia(organizer, event.id, await photo(), { visibility: "PUBLIC", albumId: album!.id });
    await expect(getMediaItem(null, inAlbum.id)).rejects.toThrow(/bulunamadı/);
  });

  it("beğeni, yorum, etiket ve içerik bildirimi; bildirim çözülünce içerik gizlenir", async () => {
    const { event, organizer, a, b, outsider } = await setup();
    const item = await uploadMedia(organizer, event.id, await photo(), { visibility: "PUBLIC" });
    expect(await toggleLike(outsider, item.id)).toEqual({ liked: true });
    expect(await toggleLike(outsider, item.id)).toEqual({ liked: false });
    await toggleLike(a, item.id);
    const comment = await addComment(b, item.id, { body: "Harika kare!" });
    await expect(hideComment(a, comment.id)).rejects.toThrow(/bulunamadı/);
    await expect(tagUser(a, item.id, b.id)).rejects.toThrow(/bulunamadı/);
    await expect(tagUser(organizer, item.id, outsider.id)).rejects.toThrow(/etkinlik üyeleri/);
    await tagUser(organizer, item.id, b.id);
    expect(await db.notification.count({ where: { userId: b.id, title: { contains: "etiketlendin" } } })).toBe(1);
    await removeTag(b, item.id, b.id);
    expect(await db.mediaTag.count()).toBe(0);
    const view = await getMediaItem(a, item.id);
    expect(view).toMatchObject({ likes: 1, likedByMe: true });
    await reportContent(outsider, item.id, { reason: "Yorum hakaret içeriyor", commentId: comment.id });
    await expect(reportContent(outsider, item.id, { reason: "Tekrar bildirim", commentId: comment.id })).rejects.toThrow(/zaten bildirdiniz/);
    await reportContent(a, item.id, { reason: "Fotoğraf izinsiz çekildi" });
    const reports = (await getMediaAdmin(organizer, event.id)).reports;
    expect(reports).toHaveLength(2);
    const commentReport = reports.find((r) => r.commentId)!;
    await resolveReport(organizer, commentReport.id, { action: "HIDE" });
    expect((await getMediaItem(a, item.id)).comments).toHaveLength(0);
    expect((await getMediaItem(organizer, item.id)).comments[0].isHidden).toBe(true);
    const photoReport = reports.find((r) => !r.commentId)!;
    await resolveReport(organizer, photoReport.id, { action: "HIDE", resolution: "İzin yok" });
    await expect(getMediaItem(outsider, item.id)).rejects.toThrow(/bulunamadı/);
    await expect(resolveReport(organizer, photoReport.id, { action: "DISMISS" })).rejects.toThrow(/zaten/);
    expect(await db.auditLog.count({ where: { action: "media.report_hide" } })).toBe(2);
  });
});
