import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const prod = {
  APP_ENV: "production", NODE_ENV: "production", DATABASE_URL: "postgresql://u:p@db/x", APP_URL: "https://kamp.example.edu.tr",
  GAMES_ORIGIN: "https://oyna.example.edu.tr", SMTP_HOST: "smtp.example.edu.tr", BETTER_AUTH_SECRET: "q8Zr2LwT9vNc4XpH7yKb3MdF6sJg1VtE0aRu5WiO",
};
const issues = (source: Record<string, string>) => { const r = parseEnv(source); return r.success ? [] : r.error.issues.map((i) => i.path.join(".")); };

describe("ortam yapılandırması", () => {
  it("geçerli üretim yapılandırmasını kabul eder", () => expect(issues(prod)).toEqual([]));
  it("üretimde örnek gizli anahtar, http adres, aynı oyun origin'i ve eksik SMTP reddedilir", () => {
    expect(issues({ ...prod, BETTER_AUTH_SECRET: "replace-with-a-long-random-secret-at-least-32-chars" })).toContain("BETTER_AUTH_SECRET");
    expect(issues({ ...prod, BETTER_AUTH_SECRET: "a".repeat(40) })).toContain("BETTER_AUTH_SECRET");
    expect(issues({ ...prod, APP_URL: "http://kamp.example.edu.tr" })).toContain("APP_URL");
    expect(issues({ ...prod, GAMES_ORIGIN: "https://kamp.example.edu.tr" })).toContain("GAMES_ORIGIN");
    expect(issues({ ...prod, SMTP_HOST: "" })).toContain("SMTP_HOST");
  });
  it("geliştirmede SMTP ve oyun origin'i isteğe bağlıdır", () => {
    expect(issues({ DATABASE_URL: "postgresql://x", APP_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "dev-secret-dev-secret-dev-secret-123" })).toEqual([]);
  });
  it("S3 seçilince kova ve anahtarlar zorunludur; saklama süresi 6 aydan kısa olamaz", () => {
    expect(issues({ ...prod, STORAGE_DRIVER: "s3" })).toEqual(["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]);
    expect(issues({ ...prod, STORAGE_DRIVER: "s3", S3_BUCKET: "gamejam", S3_ACCESS_KEY_ID: "a", S3_SECRET_ACCESS_KEY: "b" })).toEqual([]);
    expect(issues({ ...prod, STORAGE_DRIVER: "vercel-blob" })).toEqual(["BLOB_READ_WRITE_TOKEN"]);
    expect(issues({ ...prod, STORAGE_DRIVER: "vercel-blob", BLOB_READ_WRITE_TOKEN: "t", CRON_SECRET: "kisa" })).toEqual(["CRON_SECRET"]);
    expect(issues({ ...prod, DATA_RETENTION_MONTHS: "" })).toEqual([]);
    expect(issues({ ...prod, DATA_RETENTION_MONTHS: "24" })).toEqual([]);
    expect(issues({ ...prod, DATA_RETENTION_MONTHS: "1" })).toEqual(["DATA_RETENTION_MONTHS"]);
  });
  it("tek tıkla demo girişi varsayılan olarak kapalıdır, yalnızca açıkça true yazılınca açılır", () => {
    const demoLogin = (value?: string) => parseEnv({ ...prod, ...(value === undefined ? {} : { DEMO_LOGIN: value }) }).data?.DEMO_LOGIN;
    expect(demoLogin()).toBe(false);
    expect(demoLogin("")).toBe(false);
    expect(demoLogin("false")).toBe(false);
    expect(demoLogin("true")).toBe(true);
    expect(issues({ ...prod, DEMO_LOGIN: "evet" })).toEqual(["DEMO_LOGIN"]);
  });
});
