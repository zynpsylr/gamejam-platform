import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

/** Yalnızca ret durumları: komut, veritabanına bağlanmadan önce çıkar. */
const seed = (extra: Record<string, string>) =>
  spawnSync("npx", ["tsx", "prisma/seed.ts"], { encoding: "utf8", env: { ...process.env, APP_ENV: "production", ALLOW_DEMO_SEED: "", SEED_ADMIN_EMAIL: "y@kamp.test", SEED_ADMIN_PASSWORD: "yonetici-sifresi", SEED_DEMO_PASSWORD: "", DATABASE_URL: "postgresql://x:x@127.0.0.1:1/yok", ...extra } });

describe("üretimde demo verisi", () => {
  it("açık izin olmadan, ortak şifreyle veya S3 deposuyla çalışmaz", () => {
    const blocked = seed({});
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain("ALLOW_DEMO_SEED");
    expect(seed({ ALLOW_DEMO_SEED: "true" }).stderr).toContain("SEED_DEMO_PASSWORD");
    expect(seed({ ALLOW_DEMO_SEED: "true", SEED_DEMO_PASSWORD: "yonetici-sifresi" }).stderr).toContain("SEED_DEMO_PASSWORD");
    expect(seed({ ALLOW_DEMO_SEED: "true", SEED_DEMO_PASSWORD: "demo-sifresi-1", STORAGE_DRIVER: "s3" }).stderr).toContain("STORAGE_DIR");
  });
});
