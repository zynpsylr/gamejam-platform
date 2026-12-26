import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { UPLOAD_URL_PREFIX } from "@/config/uploads";
import { db } from "@/lib/db";
import { readImage } from "@/lib/storage";
import { createEvent, updateEventTheme, updateEventThemeImage } from "@/modules/events/service";
import { addMaterial, setMaterialActive, createTraining } from "@/modules/trainings/service";
import { getMaterialFile } from "@/modules/trainings/queries";
import { getUploadedImage } from "@/modules/uploads/queries";
import { updateTeamLogo } from "@/modules/teams/service";
import { updateOwnPhoto } from "@/modules/users/service";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { addMembership, createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn(async () => ({ delivered: false, reason: "NOT_CONFIGURED" })) }));
const png = async () => new File([new Uint8Array(await sharp({ create: { width: 900, height: 300, channels: 3, background: "#ff6fae" } }).png().toBuffer())], "foto.png", { type: "image/png" });
const key = (url: string | null) => url!.slice(UPLOAD_URL_PREFIX.length);
const theme = { primaryColor: "#12DDE3", secondaryColor: "#0957B8", accentColor: "#A3F34B", backgroundColor: "#07152F", surfaceColor: "#0C2850", textColor: "#F4F8FF", displayFont: "PIXELIFY_SANS", mascotImageUrl: "", logoUrl: "", coverImageUrl: "", homeSections: ["ABOUT"] };

describe("görsel ve materyal yükleme", () => {
  beforeEach(resetDatabase);

  it("profil fotoğrafı küçültülür, yalnızca sahibine ve yöneticiye görünür; herkese açık ekipteyse yayınlanır", async () => {
    const [actor, other, admin] = await Promise.all([createActor(), createActor(), createActor({ globalRoles: ["SYSTEM_ADMIN"] })]);
    const { url } = await updateOwnPhoto(actor, await png());
    expect((await sharp((await getUploadedImage(actor, key(url))).bytes).metadata()).width).toBe(512);
    await expect(getUploadedImage(admin, key(url))).resolves.toMatchObject({ isPublic: false });
    await expect(getUploadedImage(other, key(url))).rejects.toThrow();
    await expect(getUploadedImage(null, key(url))).rejects.toThrow();
    const event = await createTestEvent({ publishStatus: "PUBLISHED" });
    const membership = await addMembership(event.id, actor.id, "INSTRUCTOR");
    await db.eventMembership.update({ where: { id: membership.id }, data: { isPublic: true } });
    await expect(getUploadedImage(null, key(url))).resolves.toMatchObject({ isPublic: true });

    const second = await updateOwnPhoto(actor, await png());
    await expect(readImage(key(url))).rejects.toThrow();
    await updateOwnPhoto(actor, null);
    await expect(readImage(key(second.url))).rejects.toThrow();
    expect((await db.user.findUniqueOrThrow({ where: { id: actor.id } })).image).toBeNull();
    await expect(updateOwnPhoto(actor, new File(["<svg/>"], "x.png", { type: "image/png" }))).rejects.toThrow(/okunamadı/);
  });

  it("etkinlik görselini yalnızca organizatör yükler; taslakta gizlidir; kopyalanan etkinliğin görseli korunur", async () => {
    const [admin, organizer, outsider] = await Promise.all([createActor({ globalRoles: ["SYSTEM_ADMIN"] }), createActor(), createActor()]);
    const event = await createTestEvent();
    await addMembership(event.id, organizer.id, "ORGANIZER");
    await expect(updateEventThemeImage(outsider, event.id, "logoUrl", await png())).rejects.toThrow();
    await expect(updateEventThemeImage(organizer, event.id, "primaryColor", await png())).rejects.toThrow();
    const { url } = await updateEventThemeImage(organizer, event.id, "coverImageUrl", await png());
    await expect(getUploadedImage(organizer, key(url))).resolves.toMatchObject({ isPublic: false });
    await expect(getUploadedImage(null, key(url))).rejects.toThrow();

    // Yüklenen adres yalnızca kendi alanında kalabilir; başka alana veya etkinliğe elle yazılamaz.
    await updateEventTheme(organizer, event.id, { ...theme, coverImageUrl: url! });
    await expect(updateEventTheme(organizer, event.id, { ...theme, coverImageUrl: url!, logoUrl: url! })).rejects.toThrow(/Görsel adresi/);

    const copy = await createEvent(admin, { copyFromEventId: event.id, name: "Kopya", year: 2028, slug: "kopya-2028", summary: "", description: "", location: "" });
    await updateEventThemeImage(organizer, event.id, "coverImageUrl", null);
    await expect(readImage(key(url))).resolves.toBeTruthy();
    await updateEventTheme(admin, copy.id, theme);
    await expect(readImage(key(url))).rejects.toThrow();

    await db.event.update({ where: { id: event.id }, data: { publishStatus: "ARCHIVED" } });
    await expect(updateEventThemeImage(organizer, event.id, "logoUrl", await png())).rejects.toThrow();
  });

  it("materyal dosyasını eğitmen ekler, katılımcı indirir; gizlenince ve etkinlik dışından erişilemez", async () => {
    const now = Date.now();
    const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "TRAINING", startsAt: new Date(now - 864e5), endsAt: new Date(now + 864e6) });
    const [organizer, instructor, participant, outsider] = await Promise.all([createActor(), createActor(), createActor(), createActor()]);
    await addMembership(event.id, organizer.id, "ORGANIZER");
    await addMembership(event.id, instructor.id, "INSTRUCTOR");
    await addMembership(event.id, participant.id, "PARTICIPANT");
    const training = await createTraining(organizer, event.id, { title: "Godot'a giriş", description: "Sahne yapısı", location: "Lab 1", instructors: [{ userId: instructor.id, role: "INSTRUCTOR" }], startsAt: toLocalDateTimeInput(new Date(now + 36e5)), endsAt: toLocalDateTimeInput(new Date(now + 72e5)) });
    const file = new File(["%PDF-1.7 ders"], "Ders notu.pdf", { type: "text/html" });
    await expect(addMaterial(participant, training.id, { title: "Ders notu" }, file)).rejects.toThrow();
    await expect(addMaterial(instructor, training.id, { title: "İkisi", url: "https://example.com" }, file)).rejects.toThrow(/ikisi birden/);
    await expect(addMaterial(instructor, training.id, { title: "Hiçbiri", url: "" })).rejects.toThrow();
    const material = await addMaterial(instructor, training.id, { title: "Ders notu", url: "" }, file);
    const download = await getMaterialFile(participant, material.id);
    expect(download).toMatchObject({ originalName: "Ders notu.pdf", mimeType: "application/pdf" });
    expect(download.bytes.toString()).toBe("%PDF-1.7 ders");
    await expect(getMaterialFile(outsider, material.id)).rejects.toThrow();
    await setMaterialActive(instructor, material.id, false);
    await expect(getMaterialFile(participant, material.id)).rejects.toThrow();
    await expect(getMaterialFile(instructor, material.id)).resolves.toBeTruthy();
    const link = await addMaterial(instructor, training.id, { title: "Bağlantı", url: "https://example.com/a" });
    await expect(getMaterialFile(instructor, link.id)).rejects.toThrow();
  });

  it("takım logosunu üye yükler; oyun yayınlanana kadar yalnızca takımı görenlere açıktır", async () => {
    const event = await createTestEvent({ publishStatus: "PUBLISHED", teamsPublishedAt: new Date() });
    const [member, outsider] = await Promise.all([createActor(), createActor()]);
    await addMembership(event.id, member.id, "PARTICIPANT");
    const team = await db.team.create({ data: { eventId: event.id, number: 1, name: "Takım 1", members: { create: { eventId: event.id, userId: member.id, category: "PROGRAMMER" } } } });
    await expect(updateTeamLogo(outsider, team.id, await png())).rejects.toThrow(/bulunamadı/);
    const { url } = await updateTeamLogo(member, team.id, await png());
    await expect(getUploadedImage(member, key(url))).resolves.toMatchObject({ isPublic: false });
    await expect(getUploadedImage(outsider, key(url))).rejects.toThrow();
    await expect(getUploadedImage(null, key(url))).rejects.toThrow();
    const game = await db.game.create({ data: { eventId: event.id, teamId: team.id, title: "Oyun" } });
    const version = await db.gameVersion.create({ data: { gameId: game.id, number: 1, entryPath: "index.html", fileCount: 1, totalBytes: 1, archiveBytes: 1, checksum: "x" } });
    await db.game.update({ where: { id: game.id }, data: { finalVersionId: version.id, submittedAt: new Date(), publishStatus: "APPROVED", publishedAt: new Date() } });
    await expect(getUploadedImage(null, key(url))).resolves.toMatchObject({ isPublic: true });
    await updateTeamLogo(member, team.id, null);
    await expect(readImage(key(url))).rejects.toThrow();
  });
});
