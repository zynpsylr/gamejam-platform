import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { addComment, hideComment, moderateMedia, removeTag, removeTeamTag, reportContent, resolveReport, saveAlbum, tagTeam, tagUser, toggleLike, uploadMedia } from "@/modules/media/service";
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

  it("takım etiketi: yalnızca etkinliğin yayınlanmış takımı; üyeler bildirim alır ve etiketi kaldırabilir", async () => {
    const { event, organizer, a, b, outsider } = await setup();
    const other = await createTestEvent({ publishStatus: "PUBLISHED", teamsPublishedAt: new Date() });
    const [team, foreign] = await Promise.all([event, other].map((e) => db.team.create({ data: { eventId: e.id, number: 1, name: "Pikseller" } })));
    await db.teamMember.create({ data: { teamId: team.id, eventId: event.id, userId: a.id, category: "PROGRAMMER" } });
    const item = await uploadMedia(organizer, event.id, await photo(), { visibility: "PUBLIC" });
    // Takımlar açıklanmadan ne etiketlenebilir ne de seçenek olarak görünür.
    await expect(tagTeam(organizer, item.id, team.id)).rejects.toThrow(/yayınlanmış takımları/);
    expect((await getMediaItem(organizer, item.id)).teams).toEqual([]);
    await db.event.update({ where: { id: event.id }, data: { teamsPublishedAt: new Date() } });
    await expect(tagTeam(organizer, item.id, foreign.id)).rejects.toThrow(/yayınlanmış takımları/);
    await expect(tagTeam(b, item.id, team.id)).rejects.toThrow(/bulunamadı/);
    await tagTeam(organizer, item.id, team.id);
    await tagTeam(organizer, item.id, team.id);
    expect(await db.notification.count({ where: { userId: a.id, title: { contains: "etiketlendi" } } })).toBe(1);
    expect((await getMediaItem(null, item.id)).teamTags).toEqual([{ id: team.id, name: "Pikseller", canRemove: false }]);
    expect((await getMediaItem(a, item.id)).teamTags[0].canRemove).toBe(true);
    await expect(removeTeamTag(outsider, item.id, team.id)).rejects.toThrow(/bulunamadı/);
    await removeTeamTag(a, item.id, team.id);
    expect(await db.mediaTeamTag.count()).toBe(0);
  });

  it("depolama kotası eş zamanlı yüklemede de aşılmaz; video kotaya girmez", async () => {
    const { event, organizer, a } = await setup();
    const first = await uploadMedia(organizer, event.id, await photo(), { visibility: "PUBLIC" });
    expect(first.sizeBytes).toBeGreaterThan(0);
    // 1 MB kotada yalnızca bir fotoğraflık yer bırakılır.
    await db.eventSettings.update({ where: { eventId: event.id }, data: { mediaQuotaMb: 1 } });
    await db.mediaItem.update({ where: { id: first.id }, data: { sizeBytes: 1024 * 1024 - first.sizeBytes } });
    const results = await Promise.allSettled([uploadMedia(organizer, event.id, await photo(), { visibility: "PUBLIC" }), uploadMedia(a, event.id, await photo(), { visibility: "PUBLIC" })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(String((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason)).toMatch(/kotası doldu/);
    await expect(uploadMedia(organizer, event.id, null, { visibility: "PUBLIC", videoUrl: "https://youtu.be/abcdef123" })).resolves.toBeTruthy();
    expect((await getMediaAdmin(organizer, event.id)).storage).toEqual({ usedBytes: 1024 * 1024, quotaBytes: 1024 * 1024 });
  });

  it("galeri tarih filtresi Türkiye gününe göre çalışır ve sayfalanır", async () => {
    const { event } = await setup();
    // 9 Mayıs 22:30 UTC, Türkiye'de 10 Mayıs 01:30'dur.
    await db.mediaItem.createMany({ data: Array.from({ length: 30 }, (_, i) => ({ eventId: event.id, videoUrl: "https://youtu.be/video" + i, status: "APPROVED" as const, visibility: "PUBLIC" as const, createdAt: new Date(i < 26 ? "2026-05-09T22:30:00Z" : "2026-05-20T10:00:00Z") })) });
    const day = await getPublicGallery({ from: "2026-05-10", to: "2026-05-10" });
    expect([day.total, day.pageCount, day.items.length]).toEqual([26, 2, 24]);
    expect((await getPublicGallery({ from: "2026-05-10", to: "2026-05-10", page: 2 })).items).toHaveLength(2);
    expect((await getPublicGallery({ to: "2026-05-09" })).total).toBe(0);
    expect((await getPublicGallery({ page: 99 })).page).toBe(2);
  });
});
