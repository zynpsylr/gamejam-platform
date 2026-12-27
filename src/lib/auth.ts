import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { SITE_NAME } from "@/config/site";
import { db } from "@/lib/db";
import { demoSignIn, isBlockedDemoAccount } from "@/lib/demo";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_RESET_TTL_SECONDS = 60 * 60; // 1 saat
export const ACCOUNT_ACTIVATION_TTL_SECONDS = 60 * 60 * 72; // 72 saat

const config = env();

export const auth = betterAuth({
  appName: SITE_NAME,
  baseURL: config.APP_URL,
  secret: config.BETTER_AUTH_SECRET,
  trustedOrigins: [config.APP_URL],
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Genel kayıt ekranı yok: hesapları yetkili kişiler oluşturur (modules/users).
    disableSignUp: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: PASSWORD_RESET_TTL_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      const url = `${config.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
      await sendMail({
        to: user.email,
        subject: "Şifre sıfırlama bağlantınız",
        text: `Merhaba ${user.name},\n\nŞifrenizi sıfırlamak için aşağıdaki bağlantıyı kullanın. Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir.\n\n${url}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
      });
    },
    onPasswordReset: async ({ user }) => {
      // Sıfırlama/aktivasyon bağlantısı e-postaya gönderildiği için adres doğrulanmış sayılır.
      await db.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    },
  },
  user: {
    additionalFields: {
      isActive: { type: "boolean", required: false, defaultValue: true, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 gün
    updateAge: 60 * 60 * 24, // günde bir yenile
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/demo/sign-in": { window: 60, max: 30 },
      "/request-password-reset": { window: 300, max: 5 },
      "/reset-password": { window: 300, max: 10 },
    },
  },
  advanced: {
    database: { generateId: "uuid" },
    // HTTPS üzerinden sunuluyorsa Secure cookie (__Secure- öneki). Üretimde APP_URL https zorunludur (env.ts).
    useSecureCookies: config.APP_URL.startsWith("https://"),
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { isActive: true, email: true } });
          if (!user?.isActive || isBlockedDemoAccount(user.email)) {
            throw new APIError("FORBIDDEN", { code: "ACCOUNT_INACTIVE", message: "Hesabınız aktif değil. Lütfen yöneticinizle iletişime geçin." });
          }
        },
      },
    },
  },
  // Server action içinden yapılan auth çağrılarında cookie'lerin set edilmesi için (en sonda olmalı).
  plugins: [demoSignIn(), nextCookies()],
});

/**
 * Hesap aktivasyonu için süreli ve tek kullanımlık token üretir.
 * Better Auth'un şifre sıfırlama doğrulama kaydını kullanır; böylece token
 * /reset-password akışında doğrulanır, kullanılınca silinir ve ilk şifre ile credential hesabı oluşur.
 * Bu davranış tests/integration/auth.test.ts ile güvence altındadır.
 */
export async function createActivationToken(userId: string): Promise<string> {
  const ctx = await auth.$context;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Buffer.from(bytes).toString("base64url");
  await ctx.internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`,
    value: userId,
    expiresAt: new Date(Date.now() + ACCOUNT_ACTIVATION_TTL_SECONDS * 1000),
  });
  return token;
}
