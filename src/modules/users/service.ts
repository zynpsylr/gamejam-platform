import "server-only";
import { db } from "@/lib/db";
import { createActivationToken, ACCOUNT_ACTIVATION_TTL_SECONDS } from "@/lib/auth";
import { type Actor, requireSystemAdmin } from "@/lib/authorization";
import { ConflictError, NotFoundError, ValidationError, isUniqueViolation } from "@/lib/errors";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { writeAudit } from "@/modules/audit/service";
import { createUserSchema, profileSchema, updateUserSchema } from "@/modules/users/schemas";

export type ActivationEmailStatus = "sent" | "not_configured" | "failed";

/**
 * Aktivasyon bağlantısı üretip e-postayla gönderir. Gönderim hatası fırlatılmaz:
 * hesap oluşturma gibi ana işlem geri alınmaz, durum döndürülür ve denetim kaydına yazılır.
 */
async function sendActivationEmail(actor: Actor, user: { id: string; name: string; email: string }): Promise<ActivationEmailStatus> {
  const token = await createActivationToken(user.id);
  const url = `${env().APP_URL}/reset-password?token=${encodeURIComponent(token)}&activate=1`;
  const hours = ACCOUNT_ACTIVATION_TTL_SECONDS / 3600;
  try {
    const result = await sendMail({
      to: user.email,
      subject: "Oyun Geliştirme Kampı hesabınızı etkinleştirin",
      text: `Merhaba ${user.name},\n\nSizin için bir hesap oluşturuldu. Şifrenizi belirleyip hesabınızı etkinleştirmek için aşağıdaki bağlantıyı kullanın. Bağlantı ${hours} saat geçerlidir ve yalnızca bir kez kullanılabilir.\n\n${url}`,
    });
    const status: ActivationEmailStatus = result.delivered ? "sent" : "not_configured";
    await writeAudit(db, { actorId: actor.id, action: "user.activation_email_requested", entityType: "User", entityId: user.id, metadata: { status } });
    return status;
  } catch (error) {
    console.error("[users] Aktivasyon e-postası gönderilemedi", error);
    await writeAudit(db, { actorId: actor.id, action: "user.activation_email_failed", entityType: "User", entityId: user.id });
    return "failed";
  }
}

/** Yönetici tarafından hesap oluşturma. Şifre yoktur; kullanıcı aktivasyon bağlantısıyla belirler. */
export async function createUser(actor: Actor, raw: unknown) {
  requireSystemAdmin(actor);
  const input = createUserSchema.parse(raw);
  let user;
  try {
    user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          roles: input.isSystemAdmin ? { create: { role: "SYSTEM_ADMIN" } } : undefined,
        },
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: "user.created",
        entityType: "User",
        entityId: created.id,
        metadata: { isSystemAdmin: input.isSystemAdmin },
      });
      return created;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ValidationError("Bu e-posta ile kayıtlı bir kullanıcı var.", { email: ["Bu e-posta kullanılıyor."] });
    throw error;
  }
  const emailStatus = await sendActivationEmail(actor, user);
  return { user, emailStatus };
}

export async function updateUser(actor: Actor, userId: string, raw: unknown) {
  requireSystemAdmin(actor);
  const input = updateUserSchema.parse(raw);
  const existing = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!existing) throw new NotFoundError("Kullanıcı bulunamadı.");
  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id: userId }, data: input });
    await writeAudit(tx, { actorId: actor.id, action: "user.updated", entityType: "User", entityId: userId });
    return user;
  });
}

/** Aktifleştirme/pasifleştirme. Pasifleştirmede kullanıcının tüm oturumları aynı transaction içinde silinir. */
export async function setUserActive(actor: Actor, userId: string, active: boolean) {
  requireSystemAdmin(actor);
  if (userId === actor.id && !active) throw new ConflictError("Kendi hesabınızı pasifleştiremezsiniz.");
  const user = await db.user.findUnique({ where: { id: userId }, include: { roles: true } });
  if (!user) throw new NotFoundError("Kullanıcı bulunamadı.");
  if (user.isActive === active) return user;

  return db.$transaction(async (tx) => {
    if (!active && user.roles.some((r) => r.role === "SYSTEM_ADMIN")) {
      await assertAnotherActiveAdmin(tx, userId);
    }
    const updated = await tx.user.update({
      where: { id: userId },
      data: { isActive: active, deactivatedAt: active ? null : new Date() },
    });
    if (!active) await tx.session.deleteMany({ where: { userId } });
    await writeAudit(tx, { actorId: actor.id, action: active ? "user.activated" : "user.deactivated", entityType: "User", entityId: userId });
    return updated;
  });
}

async function assertAnotherActiveAdmin(tx: Parameters<typeof writeAudit>[0], exceptUserId: string) {
  const others = await tx.userRole.count({ where: { role: "SYSTEM_ADMIN", userId: { not: exceptUserId }, user: { isActive: true } } });
  if (others === 0) throw new ConflictError("Sistemde en az bir aktif sistem yöneticisi kalmalı.");
}

/** Global sistem yöneticisi rolünü verir/alır. */
export async function setSystemAdmin(actor: Actor, userId: string, grant: boolean) {
  requireSystemAdmin(actor);
  if (userId === actor.id && !grant) throw new ConflictError("Kendi yöneticilik rolünüzü kaldıramazsınız.");
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, isActive: true } });
  if (!user) throw new NotFoundError("Kullanıcı bulunamadı.");
  if (grant && !user.isActive) throw new ConflictError("Pasif kullanıcıya rol verilemez.");

  await db.$transaction(async (tx) => {
    if (grant) {
      await tx.userRole.upsert({ where: { userId_role: { userId, role: "SYSTEM_ADMIN" } }, create: { userId, role: "SYSTEM_ADMIN" }, update: {} });
    } else {
      await assertAnotherActiveAdmin(tx, userId);
      await tx.userRole.deleteMany({ where: { userId, role: "SYSTEM_ADMIN" } });
    }
    await writeAudit(tx, {
      actorId: actor.id,
      action: grant ? "user.role_granted" : "user.role_revoked",
      entityType: "User",
      entityId: userId,
      metadata: { role: "SYSTEM_ADMIN" },
    });
  });
}

/** Henüz şifre belirlememiş kullanıcıya yeni aktivasyon bağlantısı gönderir. */
export async function resendActivation(actor: Actor, userId: string) {
  requireSystemAdmin(actor);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, isActive: true, accounts: { where: { providerId: "credential" }, select: { id: true } } },
  });
  if (!user) throw new NotFoundError("Kullanıcı bulunamadı.");
  if (!user.isActive) throw new ConflictError("Pasif kullanıcıya aktivasyon bağlantısı gönderilemez.");
  if (user.accounts.length > 0) throw new ConflictError("Kullanıcı hesabını zaten etkinleştirmiş. Gerekirse şifre sıfırlama kullanılabilir.");
  return sendActivationEmail(actor, user);
}

/** Kullanıcı yalnızca kendi profilini günceller (kimlik oturumdan gelir). */
export async function updateOwnProfile(actor: Actor, raw: unknown) {
  const input = profileSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id: actor.id }, data: input });
    await writeAudit(tx, { actorId: actor.id, action: "user.profile_updated", entityType: "User", entityId: actor.id });
    return user;
  });
}
