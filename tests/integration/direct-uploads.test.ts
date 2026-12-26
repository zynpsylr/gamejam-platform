import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPayloadFromClientToken } from "@vercel/blob/client";
import { strToU8, zipSync } from "fflate";
import { db } from "@/lib/db";
import { createVercelBlobBackend, storage } from "@/lib/storage-backend";
import { DIRECT_UPLOAD_THRESHOLD } from "@/modules/direct-uploads/schemas";
import { receiveUploads, removeAbandonedUploads, requestDirectUpload } from "@/modules/direct-uploads/service";
import { saveGameInfo, uploadGameVersion } from "@/modules/games/service";
import { withDirectUpload } from "@/lib/direct-upload";
import { createActor, createTestEvent, resetDatabase } from "../helpers/factories";

/** Vercel Blob'un bellekteki karşılığı; izin (client token) üretimi gerçek SDK ile yapılır. */
const blobs = vi.hoisted(() => new Map<string, { data: Buffer; uploadedAt: Date }>());
vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (key: string, data: Buffer) => { if (blobs.has(key)) throw new Error("exists"); blobs.set(key, { data, uploadedAt: new Date() }); }),
  get: vi.fn(async (key: string) => (blobs.has(key) ? { statusCode: 200, stream: new Blob([new Uint8Array(blobs.get(key)!.data)]).stream() } : null)),
  del: vi.fn(async (keys: string | string[]) => { for (const key of [keys].flat()) blobs.delete(key); }),
  list: vi.fn(async ({ prefix = "", cursor }: { prefix?: string; cursor?: string }) => {
    const all = [...blobs].filter(([k]) => k.startsWith(prefix)).map(([pathname, b]) => ({ pathname, uploadedAt: b.uploadedAt }));
    const start = Number(cursor ?? 0);
    return { blobs: all.slice(start, start + 2), hasMore: start + 2 < all.length, cursor: String(start + 2) };
  }),
}));
vi.mock("@/lib/storage-backend", async (original) => {
  const actual = await original<typeof import("@/lib/storage-backend")>();
  const store = actual.createVercelBlobBackend("vercel_blob_rw_test123_gizli");
  return { ...actual, storage: () => store };
});

const H = 3_600_000;
const form = (key: string, name: string, type: string, field = "file") => { const f = new FormData(); f.set("title", "Ders"); f.set("upload:" + field, JSON.stringify({ key, name, type })); return f; };

async function openEvent() {
  const now = Date.now();
  const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "APPLICATION", applicationOpensAt: new Date(now - H), applicationClosesAt: new Date(now + H) });
  await db.applicationSettings.upsert({ where: { eventId: event.id }, update: { isEnabled: true }, create: { eventId: event.id, isEnabled: true, allowedEmailDomains: ["kamp.test"] } });
  return event;
}

describe("Vercel Blob deposu ve doğrudan yükleme", () => {
  beforeEach(async () => { await resetDatabase(); blobs.clear(); });

  it("depo yazar, okur, sayfalı listeler ve klasör siler", async () => {
    const store = createVercelBlobBackend("vercel_blob_rw_test123_gizli");
    const data = Buffer.from([0, 1, 255, 10]);
    for (const key of ["a.pdf", "games/x/index.html", "games/x/a.js", "games/x/b.js", "games/xy/index.html"]) await store.put(key, data);
    expect(await store.get("a.pdf")).toEqual(data);
    expect(await store.get("yok.pdf")).toBeNull();
    expect(await store.list()).toHaveLength(5);
    await store.removePrefix("games/x");
    expect((await store.list()).map((o) => o.key).sort()).toEqual(["a.pdf", "games/xy/index.html"]);
    await store.remove("yok.pdf");
  });

  it("izin tek anahtara ve boyuta bağlıdır; oturum, takım üyeliği ve açık başvuru ister", async () => {
    const actor = await createActor();
    const permit = (await requestDirectUpload(actor, { purpose: "material" }))!;
    expect(getPayloadFromClientToken(permit.token)).toMatchObject({ pathname: permit.key, maximumSizeInBytes: 10 * 1024 * 1024, addRandomSuffix: false });
    expect(getPayloadFromClientToken(permit.token).validUntil).toBeLessThanOrEqual(Date.now() + 15 * 60_000);
    await expect(requestDirectUpload(null, { purpose: "material" })).rejects.toThrow(/giriş/);
    await expect(requestDirectUpload(actor, { purpose: "game", teamId: crypto.randomUUID() })).rejects.toThrow(/bulunamadı/);
    await expect(requestDirectUpload(actor, { purpose: "baska" })).rejects.toThrow();

    const closed = await createTestEvent({ publishStatus: "PUBLISHED", phase: "TRAINING" });
    await expect(requestDirectUpload(null, { purpose: "transcript", slug: closed.slug }, "10.0.0.1")).rejects.toThrow(/kapalı/);
    const open = await openEvent();
    for (let i = 0; i < 20; i++) await requestDirectUpload(null, { purpose: "transcript", slug: open.slug }, "10.0.0.1");
    await expect(requestDirectUpload(null, { purpose: "transcript", slug: open.slug }, "10.0.0.1")).rejects.toThrow(/çok fazla/);
    await expect(requestDirectUpload(null, { purpose: "transcript", slug: open.slug }, "10.0.0.2")).resolves.toBeTruthy();
  });

  it("bekleyen dosya bir kez, yalnızca verildiği amaçla ve kendi klasöründen alınır", async () => {
    const { key } = (await requestDirectUpload(await createActor(), { purpose: "material" }))!;
    await storage().put(key, Buffer.from("%PDF-1.4"));
    await storage().put("gizli.pdf", Buffer.from("başkasının dosyası"));
    await expect(receiveUploads(form(key, "ders.pdf", "application/pdf"), "transcript")).rejects.toThrow(/okunamadı/);
    for (const other of ["gizli.pdf", "incoming/material/../../gizli.pdf"]) await expect(receiveUploads(form(other, "x.pdf", "application/pdf"), "material")).rejects.toThrow(/okunamadı/);
    const received = await receiveUploads(form(key, "ders.pdf", "application/pdf"), "material");
    const file = received.get("file") as File;
    expect([received.get("title"), file.name, file.type, await file.text()]).toEqual(["Ders", "ders.pdf", "application/pdf", "%PDF-1.4"]);
    expect(received.has("upload:file")).toBe(false);
    await expect(receiveUploads(form(key, "ders.pdf", "application/pdf"), "material")).rejects.toThrow(/bulunamadı/);
    expect(blobs.has("gizli.pdf")).toBe(true);
  });

  it("formu gönderilmeyen eski yüklemeler temizlenir, diğer dosyalara dokunulmaz", async () => {
    const old = new Date(Date.now() - 25 * H);
    blobs.set("incoming/game/eski", { data: Buffer.from("x"), uploadedAt: old });
    blobs.set("incoming/game/yeni", { data: Buffer.from("x"), uploadedAt: new Date() });
    blobs.set("a.pdf", { data: Buffer.from("x"), uploadedAt: old });
    expect(await removeAbandonedUploads()).toBe(1);
    expect([...blobs.keys()].sort()).toEqual(["a.pdf", "incoming/game/yeni"]);
  });

  it("çok dosyalı oyun derlemesi, yazma kotasını tüketmeden reddedilir", async () => {
    const now = Date.now();
    const event = await createTestEvent({ publishStatus: "PUBLISHED", phase: "COMPETITION", startsAt: new Date(now - 240 * H), endsAt: new Date(now + 240 * H), competitionStartsAt: new Date(now - H), competitionEndsAt: new Date(now + 20 * H), submissionDeadline: new Date(now + 20 * H), juryStartsAt: new Date(now + 30 * H), teamsPublishedAt: new Date(now - 40 * H) });
    const actor = await createActor();
    await db.eventMembership.create({ data: { eventId: event.id, userId: actor.id, role: "PARTICIPANT", category: "PROGRAMMER" } });
    const team = await db.team.create({ data: { eventId: event.id, number: 1, name: "Takım", members: { create: { eventId: event.id, userId: actor.id, category: "PROGRAMMER" } } } });
    await saveGameInfo(actor, team.id, { title: "Fener", version: 0 });
    await expect(requestDirectUpload(actor, { purpose: "game", teamId: team.id })).resolves.toBeTruthy();
    const archive = (count: number) => new File([zipSync(Object.fromEntries([["index.html", strToU8("<!doctype html>")], ...Array.from({ length: count }, (_, i) => [`a${i}.js`, strToU8("1")])]))], "oyun.zip", { type: "application/zip" });
    await expect(uploadGameVersion(actor, team.id, archive(300), {})).rejects.toThrow(/en fazla 300 dosya/);
    expect(blobs.size).toBe(0);
    await expect(uploadGameVersion(actor, team.id, archive(2), {})).resolves.toMatchObject({ number: 1 });
    expect(blobs.size).toBe(3);
  });

  it("tarayıcı tarafı: küçük dosyada istek yapmaz; depo desteklemiyorsa formu değiştirmez; ret mesajını iletir", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const withFile = (size: number) => { const f = new FormData(); f.set("image", new File([new Uint8Array(size)], "a.png", { type: "image/png" })); return f; };
    const small = withFile(1000);
    expect(await withDirectUpload(small, { purpose: "image" })).toBe(small);
    expect(fetchMock).not.toHaveBeenCalled();
    const big = withFile(DIRECT_UPLOAD_THRESHOLD + 1);
    fetchMock.mockResolvedValueOnce(Response.json({ ok: true, data: null }));
    expect(await withDirectUpload(big, { purpose: "image" })).toBe(big);
    fetchMock.mockResolvedValueOnce(Response.json({ ok: false, error: "Teslim süresi doldu." }, { status: 400 }));
    await expect(withDirectUpload(big, { purpose: "image" })).rejects.toThrow("Teslim süresi doldu.");
    fetchMock.mockRestore();
  });
});
