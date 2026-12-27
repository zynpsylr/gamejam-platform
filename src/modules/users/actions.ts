"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { UnauthorizedError, ValidationError } from "@/lib/errors";
import { passwordChangeSchema } from "@/modules/users/schemas";
import { z } from "zod";
import { hasImage, imageOrRemoval, runAction } from "@/lib/action";
import { getCurrentSessionId, requireActor } from "@/lib/authorization";
import { receiveUploads } from "@/modules/direct-uploads/service";
import * as service from "@/modules/users/service";

const id = z.uuid();

const EMAIL_MESSAGES: Record<service.ActivationEmailStatus, string> = {
  sent: "Aktivasyon e-postası gönderildi.",
  not_configured: "SMTP yapılandırılmadığı için e-posta gönderilmedi; bağlantı sunucu günlüğüne yazıldı.",
  synthetic: "Bu bir örnek adres olduğu için e-posta gönderilmedi.",
  failed: "Aktivasyon e-postası gönderilemedi. Daha sonra yeniden gönderebilirsiniz.",
};

export async function createUserAction(input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    const { user, emailStatus } = await service.createUser(actor, input);
    revalidatePath("/admin/users");
    return { id: user.id, emailStatus, emailMessage: EMAIL_MESSAGES[emailStatus] };
  }, "Kullanıcı oluşturuldu.");
}

export async function updateUserAction(userId: string, input: unknown) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.updateUser(actor, id.parse(userId), input);
    revalidatePath(`/admin/users/${userId}`);
  }, "Kullanıcı bilgileri kaydedildi.");
}

export async function setUserActiveAction(userId: string, active: boolean) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.setUserActive(actor, id.parse(userId), z.boolean().parse(active));
    revalidatePath(`/admin/users/${userId}`);
  }, active ? "Kullanıcı aktifleştirildi." : "Kullanıcı pasifleştirildi ve oturumları kapatıldı.");
}

export async function setSystemAdminAction(userId: string, grant: boolean) {
  return runAction(async () => {
    const actor = await requireActor();
    await service.setSystemAdmin(actor, id.parse(userId), z.boolean().parse(grant));
    revalidatePath(`/admin/users/${userId}`);
  }, grant ? "Sistem yöneticisi rolü verildi." : "Sistem yöneticisi rolü kaldırıldı.");
}

export async function resendActivationAction(userId: string) {
  return runAction(async () => {
    const actor = await requireActor();
    const status = await service.resendActivation(actor, id.parse(userId));
    return { emailStatus: status, emailMessage: EMAIL_MESSAGES[status] };
  });
}

export async function updateOwnProfileAction(input: unknown) {
  return runAction(async () => {
    await service.updateOwnProfile(await requireActor(), input);
    revalidatePath("/profile");
  }, "Profil bilgilerin kaydedildi.");
}

export async function updateOwnPhotoAction(form: FormData) {
  return runAction(async () => {
    const result = await service.updateOwnPhoto(await requireActor(), imageOrRemoval(await receiveUploads(form, "image")));
    revalidatePath("/profile");
    return result;
  }, hasImage(form) ? "Profil fotoğrafın güncellendi." : "Profil fotoğrafın kaldırıldı.");
}

export async function revokeOwnSessionAction(sessionId: string) {
  return runAction(async () => {
    await service.revokeOwnSession(await requireActor(), id.parse(sessionId));
    revalidatePath("/profile");
  }, "Oturum kapatıldı.");
}

export async function revokeOtherSessionsAction() {
  return runAction(async () => {
    const actor = await requireActor();
    const current = await getCurrentSessionId();
    if (!current) throw new UnauthorizedError();
    const result = await service.revokeOtherSessions(actor, current);
    revalidatePath("/profile");
    return result;
  }, "Diğer cihazlardaki oturumların kapatıldı.");
}

/** Şifre değişikliği Better Auth üzerinden; mevcut şifre doğrulanır, diğer oturumlar kapatılır. */
export async function changeOwnPasswordAction(input: unknown) {
  return runAction(async () => {
    await requireActor();
    const { currentPassword, newPassword } = passwordChangeSchema.parse(input);
    try {
      await auth.api.changePassword({ body: { currentPassword, newPassword, revokeOtherSessions: true }, headers: await headers() });
    } catch {
      throw new ValidationError("Mevcut şifre hatalı veya yeni şifre kabul edilmedi.", { currentPassword: ["Mevcut şifrenizi kontrol edin."] });
    }
  }, "Şifren değiştirildi; diğer cihazlardaki oturumların kapatıldı.");
}
