import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type MailResult = { delivered: true; messageId: string } | { delivered: false; reason: "NOT_CONFIGURED" };

let transporter: Transporter | undefined;

function getTransporter(): Transporter | undefined {
  const config = env();
  if (!config.SMTP_HOST) return undefined;
  transporter ??= nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
    auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } : undefined,
  });
  return transporter;
}

/**
 * Uygulamanın tek e-posta gönderim noktası.
 * SMTP yapılandırılmamışsa (yalnızca geliştirme/test; üretimde env doğrulaması engeller)
 * e-posta GÖNDERİLMEZ; yalnızca localhost için özel test posta kutusuna yazılır ve `delivered: false` döner.
 * SMTP hatası çağırana fırlatılır; çağıran ana işlemi geri almamalıdır.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  const transport = getTransporter();
  if (!transport) {
    const config = env();
    if (config.APP_ENV === "production" || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(config.APP_URL).hostname)) throw new Error("SMTP must be configured outside localhost");
    const directory = path.resolve(config.STORAGE_DIR, "local-mail");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const filename = Date.now() + "-" + randomUUID() + ".json";
    await writeFile(path.join(directory, filename), JSON.stringify({ ...message, createdAt: new Date().toISOString() }, null, 2), { mode: 0o600, flag: "wx" });
    console.info("[mail] Yerel test posta kutusuna kaydedildi: " + path.join(directory, filename));
    return { delivered: false, reason: "NOT_CONFIGURED" };
  }
  const info = await transport.sendMail({ from: env().MAIL_FROM, ...message });
  return { delivered: true, messageId: info.messageId };
}
