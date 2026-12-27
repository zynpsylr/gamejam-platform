import { beforeEach, describe, expect, it, vi } from "vitest";

const { transportSend } = vi.hoisted(() => ({ transportSend: vi.fn(async () => ({ messageId: "1" })) }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: transportSend }) } }));

describe("e-posta gönderimi", () => {
  beforeEach(() => { vi.resetModules(); transportSend.mockClear(); vi.stubEnv("SMTP_HOST", "smtp.example.com"); return () => vi.unstubAllEnvs(); });

  it("örnek adrese göndermez, gerçek adrese gönderir", async () => {
    const { sendMail } = await import("@/lib/mail");
    const message = { subject: "Konu", text: "Metin" };
    expect(await sendMail({ to: "Katilimci1@kamp.test", ...message })).toEqual({ delivered: false, reason: "SYNTHETIC_RECIPIENT" });
    expect(transportSend).not.toHaveBeenCalled();
    expect(await sendMail({ to: "ogrenci@example.com", ...message })).toEqual({ delivered: true, messageId: "1" });
    expect(transportSend).toHaveBeenCalledTimes(1);
  });
});
