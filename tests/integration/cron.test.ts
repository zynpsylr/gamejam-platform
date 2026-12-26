import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cron/[job]/route";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { resetDatabase } from "../helpers/factories";

vi.mock("@/lib/mail", () => ({ sendMail: vi.fn(async () => ({ delivered: true, messageId: "1" })) }));
vi.mock("@/lib/env", async (original) => {
  const actual = await original<typeof import("@/lib/env")>();
  const value = { ...actual.env(), CRON_SECRET: "cok-gizli-anahtar-123" as string | undefined };
  return { ...actual, env: () => value };
});
const call = (job: string, authorization?: string) => GET(new Request("http://localhost/api/cron/" + job, { headers: authorization ? { authorization } : {} }), { params: Promise.resolve({ job }) });

describe("zamanlanmış çağrılar (/api/cron)", () => {
  beforeEach(async () => { await resetDatabase(); vi.mocked(sendMail).mockClear(); });

  it("doğru anahtar olmadan 404 döner ve hiçbir iş çalışmaz", async () => {
    await db.emailOutbox.create({ data: { dedupeKey: "a", to: "a@kamp.test", subject: "s", text: "t" } });
    for (const header of [undefined, "Bearer yanlis", "cok-gizli-anahtar-123"]) expect((await call("due", header)).status).toBe(404);
    expect((await call("baska", "Bearer cok-gizli-anahtar-123")).status).toBe(404);
    env().CRON_SECRET = undefined;
    expect((await call("due", "Bearer undefined")).status).toBe(404);
    env().CRON_SECRET = "cok-gizli-anahtar-123";
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("doğru anahtarla süresi gelen işleri çalıştırır ve bütün kuyruğu gönderir", async () => {
    await db.emailOutbox.createMany({ data: Array.from({ length: 12 }, (_, i) => ({ dedupeKey: "k" + i, to: `a${i}@kamp.test`, subject: "s", text: "t" })) });
    const response = await call("due", "Bearer cok-gizli-anahtar-123");
    expect([response.status, await response.json()]).toEqual([200, { failed: 0, emails: 12 }]);
    expect(await db.emailOutbox.count({ where: { status: "SENT" } })).toBe(12);
    expect((await call("daily", "Bearer cok-gizli-anahtar-123")).status).toBe(200);
  });
});
