import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const config = vi.hoisted(() => ({ APP_ENV: "test", APP_URL: "http://localhost:3102", SMTP_HOST: undefined, STORAGE_DIR: "" }));
vi.mock("@/lib/env", () => ({ env: () => config }));
import { sendMail } from "@/lib/mail";
let directory: string | undefined;
afterEach(async () => {
  if (directory) {
    if (path.dirname(path.resolve(directory)) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("gamejam-mail-test-")) throw new Error("Unsafe test cleanup path");
    await rm(directory, { recursive: true, force: true });
  }
  directory = undefined; config.APP_ENV = "test"; config.APP_URL = "http://localhost:3102";
});
describe("özel yerel test posta kutusu", () => {
  it("SMTP olmadan mesajı private diske kaydeder ve teslim edildi saymaz", async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "gamejam-mail-test-")); config.STORAGE_DIR = directory;
    expect(await sendMail({ to: "test@baun.edu.tr", subject: "Doğrulama", text: "Kodun: 123456" })).toEqual({ delivered: false, reason: "NOT_CONFIGURED" });
    const files = await readdir(path.join(directory, "local-mail")); expect(files).toHaveLength(1);
    expect(JSON.parse(await readFile(path.join(directory, "local-mail", files[0]), "utf8")).text).toBe("Kodun: 123456");
  });
  it("üretimde ve yerel olmayan adreste test posta kutusunu çalıştırmaz", async () => {
    config.APP_ENV = "production";
    await expect(sendMail({ to: "test@baun.edu.tr", subject: "Doğrulama", text: "Kod" })).rejects.toThrow(/SMTP/);
    config.APP_ENV = "development"; config.APP_URL = "https://example.com";
    await expect(sendMail({ to: "test@baun.edu.tr", subject: "Doğrulama", text: "Kod" })).rejects.toThrow(/SMTP/);
  });
});
