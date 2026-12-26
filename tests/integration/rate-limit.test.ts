import { beforeEach, describe, expect, it } from "vitest";
import { ACTIONS_PER_MINUTE, consumeActionLimit, consumeRateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";

describe("yazma işlemi hız sınırı", () => {
  beforeEach(async () => { await db.rateLimit.deleteMany(); });

  it("kullanıcı başına dakikalık sınırı uygular; başka kullanıcı etkilenmez, pencere dolunca yeniden açılır", async () => {
    for (let i = 0; i < ACTIONS_PER_MINUTE; i += 1) await consumeActionLimit("a");
    await expect(consumeActionLimit("a")).rejects.toThrow(/çok fazla istek/);
    await consumeActionLimit("b");
    await db.rateLimit.updateMany({ data: { lastRequest: BigInt(Date.now() - 61_000) } });
    await consumeActionLimit("a");
  });

  it("eş zamanlı isteklerde sınır aşılmaz", async () => {
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => consumeRateLimit("test", "x", { max: 3 })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
  });
});
