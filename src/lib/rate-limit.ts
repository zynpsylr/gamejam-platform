import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";

const HOUR_MS = 3_600_000;

/** Veritabanı tabanlı hız sınırı (varsayılan pencere bir saat). Çağıranın transaction'ı geri alınsa da sayaç kalır. */
export async function consumeRateLimit(scope: string, id: string, { max, minGapMs = 0, windowMs = HOUR_MS }: { max: number; minGapMs?: number; windowMs?: number }) {
  const key = scope + ":" + createHash("sha256").update(id).digest("hex");
  const now = Date.now();
  await db.$transaction(async tx => {
    await tx.rateLimit.createMany({ data: { key, count: 0, lastRequest: BigInt(0) }, skipDuplicates: true });
    await tx.$queryRaw`SELECT id FROM rate_limits WHERE key = ${key} FOR UPDATE`;
    const rate = await tx.rateLimit.findUniqueOrThrow({ where: { key } });
    const elapsed = now - Number(rate.lastRequest);
    if (elapsed < minGapMs || (elapsed < windowMs && rate.count >= max)) throw new ConflictError("Kısa sürede çok fazla istek geldi. Biraz sonra tekrar dene.");
    await tx.rateLimit.update({ where: { key }, data: { count: elapsed >= windowMs ? 1 : rate.count + 1, lastRequest: BigInt(now) } });
  });
}

/** Oturum açmış kullanıcının yazma işlemleri (server action ve yükleme rotaları): dakikada en fazla bu kadar. */
export const ACTIONS_PER_MINUTE = 120;
export const consumeActionLimit = (userId: string) => consumeRateLimit("action", userId, { max: ACTIONS_PER_MINUTE, windowMs: 60_000 });
