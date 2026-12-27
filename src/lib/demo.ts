import "server-only";
import { createAuthEndpoint, APIError } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { z } from "zod";
import { DEMO_ACCOUNTS, SYNTHETIC_EMAIL_DOMAIN, isDemoEmail } from "@/config/demo-accounts";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { ForbiddenError } from "@/lib/errors";
import { writeAudit } from "@/modules/audit/service";

/** Üretimde demo hesapları yalnızca DEMO_LOGIN açıkken yaşar: kapatılınca şifreyle giriş ve açık oturumlar da geçersiz olur. */
export function isBlockedDemoAccount(email: string): boolean {
  const { APP_ENV, DEMO_LOGIN } = env();
  return APP_ENV === "production" && !DEMO_LOGIN && isDemoEmail(email);
}

/**
 * Herkesin girebildiği demo yöneticisi yalnızca sentetik kişilerin hesabını yönetir. Böylece siteye giren biri gerçek
 * yöneticiyi pasifleştiremez, kendine kalıcı yönetici hesabı açamaz, diğer demo hesaplarını kilitleyemez ve site üzerinden
 * yabancı adreslere e-posta gönderemez.
 */
export function assertDemoCanManage(actor: { email: string }, targetEmail: string): void {
  if (!isDemoEmail(actor.email)) return;
  if (isDemoEmail(targetEmail)) throw new ForbiddenError("Demo giriş hesapları demo yöneticisiyle değiştirilemez.");
  if (!targetEmail.endsWith(SYNTHETIC_EMAIL_DOMAIN)) throw new ForbiddenError(`Demo yöneticisi yalnızca ${SYNTHETIC_EMAIL_DOMAIN} ile biten örnek hesapları yönetebilir.`);
}

/** Demo hesabıyla bakan kişiye gerçek e-posta adresi gösterilmez. */
export function emailVisibleTo(viewer: { email: string }, email: string): string {
  return isDemoEmail(viewer.email) && !email.endsWith(SYNTHETIC_EMAIL_DOMAIN) ? "(gizli)" : email;
}

/** POST /api/auth/demo/sign-in — şifresiz, tek tıkla demo girişi. DEMO_LOGIN kapalıyken adres yokmuş gibi davranır. */
export const demoSignIn = () =>
  ({
    id: "demo-sign-in",
    endpoints: {
      signInDemo: createAuthEndpoint(
        "/demo/sign-in",
        { method: "POST", body: z.object({ role: z.enum(DEMO_ACCOUNTS.map((account) => account.role)) }) },
        async (ctx) => {
          if (!env().DEMO_LOGIN) throw new APIError("NOT_FOUND");
          const email = DEMO_ACCOUNTS.find((account) => account.role === ctx.body.role)!.email;
          const found = await ctx.context.internalAdapter.findUserByEmail(email);
          const active = found && (await db.user.count({ where: { id: found.user.id, isActive: true } }));
          if (!found || !active) throw new APIError("NOT_FOUND", { code: "DEMO_ACCOUNT_MISSING", message: "Demo hesabı bulunamadı." });
          const session = await ctx.context.internalAdapter.createSession(found.user.id);
          await setSessionCookie(ctx, { session, user: found.user });
          await writeAudit(db, { actorId: found.user.id, action: "user.demo_signed_in", entityType: "User", entityId: found.user.id });
          return ctx.json({ ok: true });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;
