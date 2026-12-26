import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { validateMaterial } from "@/lib/storage";
import { createLocalBackend, createS3Backend, type StorageBackend } from "@/lib/storage-backend";

/** S3 protokolünün kullandığımız kısmını bellekte karşılayan sunucu (yol tabanlı kova adresi, sayfalı listeleme). */
function fakeS3(objects: Map<string, Buffer>) {
  return createServer((req, res) => {
    const url = new URL(req.url!, "http://s3");
    if (!req.headers.authorization?.startsWith("AWS4-HMAC-SHA256 ")) return void res.writeHead(403).end();
    const key = decodeURIComponent(url.pathname.replace(/^\/kova\/?/, ""));
    const xml = (status: number, body: string) => void res.writeHead(status, { "content-type": "application/xml" }).end('<?xml version="1.0"?>' + body);
    if (req.method === "GET" && !key) {
      const all = [...objects.keys()].filter((k) => k.startsWith(url.searchParams.get("prefix") ?? "")).sort();
      const start = Number(url.searchParams.get("continuation-token") ?? 0);
      const more = start + 2 < all.length;
      return xml(200, `<ListBucketResult><IsTruncated>${more}</IsTruncated>${more ? `<NextContinuationToken>${start + 2}</NextContinuationToken>` : ""}${all.slice(start, start + 2).map((k) => `<Contents><Key>${k}</Key><LastModified>2026-01-01T00:00:00.000Z</LastModified></Contents>`).join("")}</ListBucketResult>`);
    }
    if (req.method === "PUT") {
      const chunks: Buffer[] = [];
      req.on("data", (c) => chunks.push(c)).on("end", () => { objects.set(key, Buffer.concat(chunks)); res.writeHead(200).end(); });
      return;
    }
    if (req.method === "DELETE") { objects.delete(key); return void res.writeHead(204).end(); }
    const body = objects.get(key);
    return body ? void res.writeHead(200).end(body) : xml(404, "<Error><Code>NoSuchKey</Code><Message>yok</Message></Error>");
  });
}

let directory: string;
let server: Server;
const backends: Record<string, StorageBackend> = {};
beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "depo-"));
  backends.yerel = createLocalBackend(directory);
  server = fakeS3(new Map()).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  backends.s3 = createS3Backend({ bucket: "kova", region: "auto", endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, accessKeyId: "test", secretAccessKey: "test-secret", forcePathStyle: true });
});
afterAll(async () => { server.close(); server.closeAllConnections(); await rm(directory, { recursive: true, force: true }); });

describe.each(["yerel", "s3"])("dosya deposu: %s", (name) => {
  it("yazar, okur, listeler; olmayan dosyada null döner ve silme hata vermez", async () => {
    const store = backends[name];
    const data = Buffer.from([0, 1, 255, 10]);
    for (const key of ["a.pdf", "images/b.webp", "games/x/index.html", "games/x/js/app.js", "games/xy/index.html"]) await store.put(key, data);
    expect(await store.get("images/b.webp")).toEqual(data);
    expect(await store.get("images/yok.webp")).toBeNull();
    expect((await store.list()).map((o) => o.key).sort()).toEqual(["a.pdf", "games/x/index.html", "games/x/js/app.js", "games/xy/index.html", "images/b.webp"]);
    await store.removePrefix("games/x");
    expect((await store.list()).map((o) => o.key).sort()).toEqual(["a.pdf", "games/xy/index.html", "images/b.webp"]);
    await store.remove("a.pdf");
    await store.remove("a.pdf");
    expect(await store.get("a.pdf")).toBeNull();
  });
});

it("yerel depo klasör dışına çıkmaz, sembolik bağlantıyı izlemez ve var olan dosyanın üzerine yazmaz", async () => {
  const store = backends.yerel;
  await expect(store.get("../sir.txt")).rejects.toThrow();
  const secret = path.join(directory, "hedef.txt");
  await writeFile(secret, "gizli");
  await symlink(secret, path.join(directory, "baglanti.txt"));
  expect(await store.get("baglanti.txt")).toBeNull();
  await expect(store.put("hedef.txt", Buffer.from("x"))).rejects.toThrow();
});

describe("eğitim materyali denetimi", () => {
  const zip = (...names: string[]) => zipSync(Object.fromEntries(names.map((n) => [n, strToU8("x")])));
  it("izinli türleri gerçek içeriğiyle kabul eder", () => {
    expect(validateMaterial("Ders.PDF", strToU8("%PDF-1.7")).mimeType).toBe("application/pdf");
    expect(validateMaterial("sunum.pptx", zip("ppt/presentation.xml")).extension).toBe("pptx");
  });
  it.each([
    ["uzantı", "betik.html", strToU8("<script>")],
    ["yanıltıcı uzantı", "ders.pdf", strToU8("MZ\u0000\u0000")],
    ["nesne üyesi adı", "x.constructor", strToU8("x")],
    ["makro", "sunum.pptx", zip("ppt/vbaProject.bin")],
    ["çalıştırılabilir", "ornek.zip", zip("klasor/kur.exe")],
    ["bozuk arşiv", "ornek.zip", new Uint8Array([0x50, 0x4b, 3, 4, 0])],
    ["boş", "ders.pdf", new Uint8Array()],
  ])("reddeder: %s", (_, name, bytes) => expect(() => validateMaterial(name, bytes)).toThrow());
});
