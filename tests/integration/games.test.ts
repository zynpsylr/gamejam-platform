import { beforeEach, describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import sharp from "sharp";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { readGameFile } from "@/lib/storage";
import { addLinkVersion, addScreenshot, overrideFinalVersion, reviewPublication, saveGameInfo, saveGameRoles, setGameCover, submitFinalVersion, uploadGameVersion } from "@/modules/games/service";
import { getGameImage, getLatestPastGames, getPublicGame, getPublicGames, getTeamGame } from "@/modules/games/queries";
import { createPlayToken, verifyPlayToken } from "@/modules/games/play-token";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn() }));
const H = 3_600_000;
const build = (label: string) => new File([zipSync({ "index.html": strToU8(`<!doctype html><title>${label}</title>`), "game.js": strToU8("console.log(1)") })], "build.zip", { type: "application/zip" });
const png = async () => new File([await sharp({ create: { width: 64, height: 36, channels: 3, background: "#336699" } }).png().toBuffer()], "shot.png", { type: "image/png" });

async function setup(window: "open" | "closed" | "jury" = "open") {
  const now = Date.now();
  const offsets = { open: [-2, 20, 30], closed: [-30, -2, 20], jury: [-30, -5, -1] }[window];
  const event = await createTestEvent({
    publishStatus: "PUBLISHED", phase: "COMPETITION", applicationOpensAt: new Date(now - 40 * 24 * H), applicationClosesAt: new Date(now - 30 * 24 * H), startsAt: new Date(now - 10 * 24 * H), endsAt: new Date(now + 10 * 24 * H),
    competitionStartsAt: new Date(now + offsets[0] * H), competitionEndsAt: new Date(now + offsets[1] * H), submissionDeadline: new Date(now + offsets[1] * H), juryStartsAt: new Date(now + offsets[2] * H), teamsPublishedAt: new Date(now - 40 * H),
  });
  const [organizer, a, b, outsider, instructor] = await Promise.all(Array.from({ length: 5 }, () => createActor()));
  await db.eventMembership.createMany({ data: [
    { eventId: event.id, userId: organizer.id, role: "ORGANIZER" }, { eventId: event.id, userId: instructor.id, role: "INSTRUCTOR" },
    { eventId: event.id, userId: a.id, role: "PARTICIPANT", category: "PROGRAMMER" }, { eventId: event.id, userId: b.id, role: "PARTICIPANT", category: "DESIGNER" }, { eventId: event.id, userId: outsider.id, role: "PARTICIPANT", category: "PROGRAMMER" },
  ] });
  const team = await db.team.create({ data: { eventId: event.id, number: 1, name: "Takım 1", members: { create: [{ eventId: event.id, userId: a.id, category: "PROGRAMMER" }, { eventId: event.id, userId: b.id, category: "DESIGNER" }] } } });
  const other = await db.team.create({ data: { eventId: event.id, number: 2, name: "Takım 2", members: { create: [{ eventId: event.id, userId: outsider.id, category: "PROGRAMMER" }] } } });
  return { event, organizer, a, b, outsider, instructor, team, other };
}

describe("oyun teslimi", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockReset().mockResolvedValue({ delivered: false, reason: "NOT_CONFIGURED" }); });

  it("takım üyesi bilgi kaydeder, sürüm yükler, nihai teslim yapar; başka takım ve organizatör takım adına yükleyemez", async () => {
    const { organizer, a, b, outsider, team } = await setup();
    await expect(uploadGameVersion(a, team.id, build("v1"), {})).rejects.toThrow(/Önce oyun bilgilerini/);
    await saveGameInfo(a, team.id, { title: "Fener", githubUrl: "https://github.com/takim/fener", version: 0 });
    await expect(saveGameInfo(b, team.id, { title: "Eski", version: 0 })).rejects.toThrow(/başka bir üye/);
    await expect(saveGameInfo(outsider, team.id, { title: "Başka", version: 1 })).rejects.toThrow(/bulunamadı/);
    await expect(uploadGameVersion(organizer, team.id, build("x"), {})).rejects.toThrow(/bulunamadı/);
    const v1 = await uploadGameVersion(a, team.id, build("v1"), { notes: "ilk" });
    const v2 = await uploadGameVersion(b, team.id, build("v2"), {});
    expect([v1.number, v2.number]).toEqual([1, 2]);
    expect((await readGameFile(v2.id, "index.html"))?.toString()).toContain("v2");
    expect(await readGameFile(v2.id, "../" + v1.id + "/index.html")).toBeNull();
    await expect(uploadGameVersion(a, team.id, new File([strToU8("x")], "x.zip"), {})).rejects.toThrow(/ZIP/);
    await submitFinalVersion(a, team.id, { versionId: v1.id });
    await submitFinalVersion(b, team.id, { versionId: v2.id });
    const view = await getTeamGame(a, team.id);
    expect(view.game).toMatchObject({ finalVersionId: v2.id, publishStatus: "PENDING" });
    expect(view.canWrite).toBe(true);
    expect(await db.emailOutbox.count({ where: { dedupeKey: { startsWith: "game-submitted:" } } })).toBe(4);
    expect(await db.auditLog.count({ where: { action: "game.submitted" } })).toBe(2);
  });

  it("teslim süresi dolunca takım hiçbir şeyi değiştiremez; organizatör jüri başlamadan gerekçeyle nihai sürümü değiştirir", async () => {
    const { event, organizer, a, team } = await setup();
    await saveGameInfo(a, team.id, { title: "Fener", version: 0 });
    const v1 = await uploadGameVersion(a, team.id, build("v1"), {});
    const v2 = await uploadGameVersion(a, team.id, build("v2"), {});
    await submitFinalVersion(a, team.id, { versionId: v1.id });
    await db.event.update({ where: { id: event.id }, data: { competitionEndsAt: new Date(Date.now() - H), submissionDeadline: new Date(Date.now() - H) } });
    await expect(uploadGameVersion(a, team.id, build("late"), {})).rejects.toThrow(/Teslim süresi doldu/);
    await expect(submitFinalVersion(a, team.id, { versionId: v2.id })).rejects.toThrow(/Teslim süresi doldu/);
    await expect(saveGameInfo(a, team.id, { title: "Yeni", version: 1 })).rejects.toThrow(/Teslim süresi doldu/);
    await expect(setGameCover(a, team.id, await png())).rejects.toThrow(/Teslim süresi doldu/);
    expect((await getTeamGame(a, team.id)).canWrite).toBe(false);
    const game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    await expect(overrideFinalVersion(a, game.id, { versionId: v2.id, reason: "Takım istedi, geç kaldı" })).rejects.toThrow(/bulunamadı/);
    await expect(overrideFinalVersion(organizer, game.id, { versionId: v2.id, reason: "kısa" })).rejects.toThrow();
    await overrideFinalVersion(organizer, game.id, { versionId: v2.id, reason: "Yükleme hatası jüri öncesi düzeltildi" });
    expect(await db.auditLog.findFirst({ where: { action: "game.final_overridden" }, select: { metadata: true } })).toMatchObject({ metadata: { from: v1.id, to: v2.id } });
    await db.event.update({ where: { id: event.id }, data: { juryStartsAt: new Date(Date.now() - 1000) } });
    await expect(overrideFinalVersion(organizer, game.id, { versionId: v1.id, reason: "Jüri başladıktan sonra deneme" })).rejects.toThrow(/Jüri değerlendirmesi başladı/);
    expect(await db.gameVersion.count({ where: { gameId: game.id } })).toBe(2);
  });

  it("eşzamanlı yükleme ve teslimde sürüm numarası tekrarlanmaz, tek nihai sürüm kalır", async () => {
    const { a, b, team } = await setup();
    await saveGameInfo(a, team.id, { title: "Fener", version: 0 });
    const uploads = await Promise.allSettled([a, b, a, b].map((actor, i) => uploadGameVersion(actor, team.id, build("v" + i), {})));
    const versions = uploads.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    expect(versions.map((v) => v.number).sort()).toEqual([1, 2, 3, 4]);
    const submits = await Promise.allSettled(versions.map((v, i) => submitFinalVersion(i % 2 ? b : a, team.id, { versionId: v.id })));
    expect(submits.every((r) => r.status === "fulfilled")).toBe(true);
    const game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    // Kayıtlı nihai sürüm, denetim kaydındaki teslimlerden biridir ve yarım durum kalmaz.
    expect(versions.map((v) => v.id)).toContain(game.finalVersionId);
    expect(game.submittedAt).not.toBeNull();
    expect(await db.auditLog.count({ where: { action: "game.submitted" } })).toBe(4);
  });

  it("teslim açılmadan yükleme yapılamaz", async () => {
    const { event, a, team } = await setup();
    await db.event.update({ where: { id: event.id }, data: { competitionStartsAt: new Date(Date.now() + H) } });
    await expect(saveGameInfo(a, team.id, { title: "Erken", version: 0 })).rejects.toThrow(/henüz açılmadı/);
  });

  it("yayın onayı: teslim edilmemiş oyun yayınlanamaz; ret gerekçe ister; galeri yalnızca onaylıları ve onaylı görselleri gösterir", async () => {
    const { organizer, a, outsider, instructor, team } = await setup();
    await saveGameInfo(a, team.id, { title: "Fener", engine: "Godot", version: 0 });
    await setGameCover(a, team.id, await png());
    await addScreenshot(a, team.id, await png(), { caption: "Bölüm 1" });
    let game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    await expect(reviewPublication(organizer, game.id, { status: "APPROVED", version: game.version })).rejects.toThrow(/Teslim edilmemiş/);
    const v1 = await uploadGameVersion(a, team.id, build("v1"), {});
    await submitFinalVersion(a, team.id, { versionId: v1.id });
    game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    expect((await getGameImage(instructor, game.id, game.coverKey!)).isPublic).toBe(false);
    await expect(getGameImage(null, game.id, game.coverKey!)).rejects.toThrow(/bulunamadı/);
    await expect(getGameImage(outsider, game.id, game.coverKey!)).rejects.toThrow(/bulunamadı/);
    await expect(getPublicGame(game.id)).rejects.toThrow(/bulunamadı/);
    await expect(reviewPublication(a, game.id, { status: "APPROVED", version: game.version })).rejects.toThrow(/bulunamadı/);
    await expect(reviewPublication(organizer, game.id, { status: "REJECTED", version: game.version })).rejects.toThrow();
    await expect(reviewPublication(organizer, game.id, { status: "APPROVED", version: game.version - 1 })).rejects.toThrow(/değişti/);
    await reviewPublication(organizer, game.id, { status: "APPROVED", version: game.version });
    const pub = await getPublicGame(game.id);
    expect(pub.playUrl).toMatch(new RegExp(`/play/${v1.id}/\\d{10}\\.[\\w-]{32}/index\\.html$`));
    expect((await getTeamGame(a, team.id)).sandbox).not.toContain("allow-same-origin");
    expect((await getGameImage(null, game.id, game.coverKey!)).isPublic).toBe(true);
    expect((await getPublicGames({ engine: "godot" })).games.map((g) => g.id)).toEqual([game.id]);
    expect((await getPublicGames({ q: "yok-boyle-oyun" })).games).toHaveLength(0);
    // Ana sayfa vitrini yalnızca bitmiş etkinliklerin oyunlarını gösterir.
    expect(await getLatestPastGames(3, new Date())).toHaveLength(0);
    expect((await getLatestPastGames(3, new Date(Date.now() + 11 * 24 * H))).map((g) => g.id)).toEqual([game.id]);
    game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    await expect(reviewPublication(organizer, game.id, { status: "REJECTED", note: "x", version: game.version })).rejects.toThrow(/geçilemez/);
    await reviewPublication(organizer, game.id, { status: "HIDDEN", version: game.version });
    await expect(getPublicGame(game.id)).rejects.toThrow(/bulunamadı/);
  });

  it("harici bağlantıyla teslim: yalnızca https, yalnızca takım üyesi; nihai teslim ve yayın sonrası oyun sayfası bağlantıyı gösterir", async () => {
    const { event, organizer, a, outsider, team } = await setup();
    const link = { externalUrl: "https://takim.itch.io/fener", notes: "Windows" };
    await expect(addLinkVersion(a, team.id, link)).rejects.toThrow(/Önce oyun bilgilerini/);
    await saveGameInfo(a, team.id, { title: "Fener", engine: "Unity", version: 0 });
    for (const externalUrl of ["", "http://takim.itch.io/fener", "javascript:alert(1)", "https://", "itch.io/fener"]) await expect(addLinkVersion(a, team.id, { externalUrl })).rejects.toThrow();
    for (const actor of [outsider, organizer]) await expect(addLinkVersion(actor, team.id, link)).rejects.toThrow(/bulunamadı/);
    const v = await addLinkVersion(a, team.id, link);
    expect(v).toMatchObject({ number: 1, externalUrl: link.externalUrl, entryPath: null, fileCount: 0 });
    expect((await uploadGameVersion(a, team.id, build("v2"), {})).number).toBe(2);
    await submitFinalVersion(a, team.id, { versionId: v.id });
    const game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    await reviewPublication(organizer, game.id, { status: "APPROVED", version: game.version });
    expect(await getPublicGame(game.id)).toMatchObject({ playUrl: null, externalUrl: link.externalUrl });
    expect(await db.auditLog.count({ where: { action: "game.version_linked", entityId: v.id } })).toBe(1);
    // Veritabanı da kaynağı olmayan veya iki kaynaklı sürümü reddeder.
    await expect(db.gameVersion.create({ data: { gameId: game.id, number: 8 } })).rejects.toThrow();
    await expect(db.gameVersion.update({ where: { id: v.id }, data: { entryPath: "index.html", checksum: "x" } })).rejects.toThrow();
    await db.event.update({ where: { id: event.id }, data: { competitionEndsAt: new Date(Date.now() - H), submissionDeadline: new Date(Date.now() - H) } });
    await expect(addLinkVersion(a, team.id, link)).rejects.toThrow(/Teslim süresi doldu/);
  });

  it("oynatma imzası sürüme ve süreye bağlıdır", () => {
    const id = "8f0e7b0e-1111-4222-8333-944455556666";
    const token = createPlayToken(id, 60);
    expect(verifyPlayToken(id, token)).toBe(true);
    expect(verifyPlayToken("8f0e7b0e-1111-4222-8333-944455556667", token)).toBe(false);
    expect(verifyPlayToken(id, token, Date.now() + 61_000)).toBe(false);
    expect(verifyPlayToken(id, token.replace(/.$/, (c) => (c === "A" ? "B" : "A")))).toBe(false);
    expect(verifyPlayToken(id, "../../etc")).toBe(false);
  });

  it("oyun türü galeride süzülür; üye görevleri yalnızca takımın aktif üyelerine yazılır ve oyun sayfasında görünür", async () => {
    const { organizer, a, b, outsider, team } = await setup();
    await saveGameInfo(a, team.id, { title: "Fener", genre: "Bulmaca", version: 0 });
    await saveGameRoles(b, team.id, { roles: { [a.id]: "Oynanış programlama", [b.id]: " Çizim " } });
    await expect(saveGameRoles(a, team.id, { roles: { [outsider.id]: "Ses" } })).rejects.toThrow(/üyesi bulunamadı/);
    await expect(saveGameRoles(organizer, team.id, { roles: { [a.id]: "X" } })).rejects.toThrow(/bulunamadı/);
    const v = await uploadGameVersion(a, team.id, build("v1"), {});
    await submitFinalVersion(a, team.id, { versionId: v.id });
    const game = await db.game.findUniqueOrThrow({ where: { teamId: team.id } });
    await reviewPublication(organizer, game.id, { status: "APPROVED", version: game.version });
    expect((await getPublicGame(game.id)).team.members.map((m) => m.gameRole).sort()).toEqual(["Oynanış programlama", "Çizim"].sort());
    const hit = await getPublicGames({ genre: "bulmaca" });
    expect([hit.total, hit.genres]).toEqual([1, ["Bulmaca"]]);
    expect((await getPublicGames({ genre: "Yarış" })).games).toHaveLength(0);
  });
});
