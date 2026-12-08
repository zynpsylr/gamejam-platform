"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import * as service from "@/modules/users/service";

const id = z.uuid();

const EMAIL_MESSAGES: Record<service.ActivationEmailStatus, string> = {
  sent: "Aktivasyon e-postası gönderildi.",
  not_configured: "SMTP yapılandırılmadığı için e-posta gönderilmedi; bağlantı sunucu günlüğüne yazıldı.",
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
