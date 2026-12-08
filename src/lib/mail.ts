import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";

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
 * e-posta GÖNDERİLMEZ, içeriği sunucu konsoluna yazılır ve `delivered: false` döner.
 * SMTP hatası çağırana fırlatılır; çağıran ana işlemi geri almamalıdır.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  const transport = getTransporter();
  if (!transport) {
    console.info(
      `[mail] SMTP yapılandırılmadı, e-posta gönderilmedi.\n  Alıcı: ${message.to}\n  Konu: ${message.subject}\n  ---\n${message.text}\n  ---`,
    );
    return { delivered: false, reason: "NOT_CONFIGURED" };
  }
  const info = await transport.sendMail({ from: env().MAIL_FROM, ...message });
  return { delivered: true, messageId: info.messageId };
}
