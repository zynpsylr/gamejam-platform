import net from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

const settings = vi.hoisted(() => ({ CLAMAV_HOST: undefined as string | undefined, CLAMAV_PORT: 0 }));
vi.mock("@/lib/env", () => ({ env: () => settings }));
import { assertCleanFile } from "@/lib/virus-scan";

/** clamd'nin INSTREAM protokolünü konuşan sahte tarayıcı: gelen parçaları birleştirir, "EICAR" görürse bulgu döner. */
function fakeClamd(reply?: string) {
  const received: Buffer[] = [];
  const server = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    socket.on("data", (data) => {
      buffer = Buffer.concat([buffer, data]);
      let offset = "zINSTREAM\0".length;
      const parts: Buffer[] = [];
      while (buffer.length >= offset + 4) {
        const length = buffer.readUInt32BE(offset);
        if (length === 0) {
          received.push(Buffer.concat(parts));
          socket.end((reply ?? (Buffer.concat(parts).includes("EICAR") ? "stream: Eicar-Test-Signature FOUND" : "stream: OK")) + "\0");
          return;
        }
        if (buffer.length < offset + 4 + length) return;
        parts.push(buffer.subarray(offset + 4, offset + 4 + length));
        offset += 4 + length;
      }
    });
  });
  return new Promise<{ server: net.Server; received: Buffer[] }>((resolve) => server.listen(0, "127.0.0.1", () => {
    settings.CLAMAV_HOST = "127.0.0.1";
    settings.CLAMAV_PORT = (server.address() as net.AddressInfo).port;
    resolve({ server, received });
  }));
}

describe("virüs taraması", () => {
  let server: net.Server | undefined;
  afterEach(() => { server?.close(); server = undefined; settings.CLAMAV_HOST = undefined; vi.restoreAllMocks(); });

  it("tanımlı değilse taramaz", async () => { await expect(assertCleanFile(new Uint8Array([1]))).resolves.toBeUndefined(); });

  it("temiz dosya eksiksiz iletilir ve geçer; zararlı dosya reddedilir", async () => {
    const clamd = await fakeClamd();
    server = clamd.server;
    const big = Buffer.alloc(200_000, 7);
    await assertCleanFile(big);
    expect(clamd.received[0].equals(big)).toBe(true);
    await expect(assertCleanFile(Buffer.from("xx EICAR xx"))).rejects.toThrow(/zararlı yazılım/);
  });

  it("tarayıcı hata verirse veya kapalıysa yükleme reddedilir", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const clamd = await fakeClamd("INSTREAM size limit exceeded. ERROR");
    await expect(assertCleanFile(Buffer.from("a"))).rejects.toThrow(/taramasından/);
    await new Promise((resolve) => clamd.server.close(resolve));
    await expect(assertCleanFile(Buffer.from("a"))).rejects.toThrow(/taramasından/);
  });
});
