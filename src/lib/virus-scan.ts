import "server-only";
import net from "node:net";
import { env } from "@/lib/env";
import { ServiceUnavailableError, ValidationError } from "@/lib/errors";

const CHUNK = 64 * 1024;
const TIMEOUT_MS = 60_000;

/** clamd INSTREAM: her parça 4 baytlık uzunluğuyla gönderilir, sıfır uzunluk akışı bitirir. Yanıt metni döner. */
export function scanWithClamd(bytes: Uint8Array, target: { host: string; port: number }, timeoutMs = TIMEOUT_MS): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(target);
    let reply = "";
    socket.setTimeout(timeoutMs, () => socket.destroy(new Error("clamd zaman aşımı")));
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < bytes.length; i += CHUNK) {
        const part = bytes.subarray(i, i + CHUNK);
        const length = Buffer.alloc(4);
        length.writeUInt32BE(part.length);
        socket.write(length);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (data) => { reply += data.toString("utf8"); });
    socket.on("error", reject);
    socket.on("close", () => { if (reply) resolve(reply.replace(/\0/g, "").trim()); else reject(new Error("clamd yanıt vermedi")); });
  });
}

/**
 * Yüklenen dosyayı ClamAV ile tarar. CLAMAV_HOST tanımlı değilse tarama yapılmaz (tür/içerik denetimi yine çalışır).
 * Tanımlıysa güvenli tarafta kalınır: tarayıcıya ulaşılamazsa veya tarama tamamlanamazsa yükleme reddedilir.
 */
export async function assertCleanFile(bytes: Uint8Array) {
  const { CLAMAV_HOST: host, CLAMAV_PORT: port } = env();
  if (!host) return;
  let reply: string;
  try {
    reply = await scanWithClamd(bytes, { host, port });
  } catch (error) {
    console.error("[virus-scan] Tarayıcıya ulaşılamadı", error instanceof Error ? error.message : error);
    throw new ServiceUnavailableError("Dosya güvenlik taramasından geçirilemedi. Biraz sonra yeniden deneyin.");
  }
  if (reply.endsWith("FOUND")) throw new ValidationError("Dosyada zararlı yazılım bulundu; yüklenemez.");
  if (!reply.endsWith("OK")) {
    console.error("[virus-scan] Tarama tamamlanamadı", reply);
    throw new ServiceUnavailableError("Dosya güvenlik taramasından geçirilemedi. Biraz sonra yeniden deneyin.");
  }
}
