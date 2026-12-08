"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { applyFieldErrors } from "@/components/forms/apply-field-errors";
import { resendActivationAction, setSystemAdminAction, setUserActiveAction, updateUserAction } from "@/modules/users/actions";
import { updateUserSchema, type UpdateUserInput } from "@/modules/users/schemas";

type Result = { ok: boolean; message?: string; error?: string } | null;

export function UserProfileForm({ userId, defaultValues }: { userId: string; defaultValues: UpdateUserInput }) {
  const [result, setResult] = useState<Result>(null);
  const form = useForm<UpdateUserInput>({ resolver: zodResolver(updateUserSchema), defaultValues });
  const onSubmit = form.handleSubmit(async (values) => {
    const response = await updateUserAction(userId, values);
    setResult(response);
    if (!response.ok) applyFieldErrors(form, response.fieldErrors);
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4 rounded-lg border bg-card p-5">
      <FormMessage result={result} />
      <FormField id="name" label="Ad soyad" error={errors.name?.message}>
        <Input id="name" aria-invalid={!!errors.name} {...form.register("name")} />
      </FormField>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Kaydediliyor…" : "Kaydet"}
        </Button>
      </div>
    </form>
  );
}

export function UserAdminActions({
  userId,
  isSelf,
  isActive,
  isSystemAdmin,
  activated,
}: {
  userId: string;
  isSelf: boolean;
  isActive: boolean;
  isSystemAdmin: boolean;
  activated: boolean;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);

  const run = async (action: () => Promise<{ ok: boolean; message?: string; error?: string }>) => {
    const result = await action();
    if (!result.ok) return result.error;
    setNotice({ tone: "success", text: result.message ?? "İşlem tamamlandı." });
    router.refresh();
  };

  return (
    <div className="grid gap-3 rounded-lg border bg-card p-4">
      <h2 className="font-semibold">Hesap işlemleri</h2>
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {!activated && isActive ? (
        <Button
          variant="outline"
          onClick={async () => {
            const result = await resendActivationAction(userId);
            if (result.ok) setNotice({ tone: result.data.emailStatus === "sent" ? "success" : "warning", text: result.data.emailMessage });
            else setNotice({ tone: "danger", text: result.error });
          }}
        >
          Aktivasyon bağlantısını yeniden gönder
        </Button>
      ) : null}
      {!isSelf ? (
        <>
          <ConfirmDialog
            trigger={<Button variant="outline">{isSystemAdmin ? "Yöneticilik rolünü kaldır" : "Sistem yöneticisi yap"}</Button>}
            title={isSystemAdmin ? "Yöneticilik rolü kaldırılsın mı?" : "Sistem yöneticisi yapılsın mı?"}
            description={
              isSystemAdmin
                ? "Kullanıcı tüm etkinliklere ve kullanıcı yönetimine erişimini kaybeder. Etkinlik rolleri etkilenmez."
                : "Kullanıcı tüm etkinliklere, kullanıcı yönetimine ve tüm kişisel verilere erişebilir."
            }
            confirmLabel={isSystemAdmin ? "Rolü kaldır" : "Yönetici yap"}
            destructive={isSystemAdmin}
            onConfirm={() => run(() => setSystemAdminAction(userId, !isSystemAdmin))}
          />
          <ConfirmDialog
            trigger={<Button variant={isActive ? "destructive" : "default"}>{isActive ? "Pasifleştir" : "Aktifleştir"}</Button>}
            title={isActive ? "Kullanıcı pasifleştirilsin mi?" : "Kullanıcı aktifleştirilsin mi?"}
            description={
              isActive
                ? "Kullanıcı giriş yapamaz ve açık oturumları hemen kapatılır. Kayıtları silinmez; daha sonra yeniden aktifleştirebilirsiniz."
                : "Kullanıcı yeniden giriş yapabilir."
            }
            confirmLabel={isActive ? "Pasifleştir" : "Aktifleştir"}
            destructive={isActive}
            onConfirm={() => run(() => setUserActiveAction(userId, !isActive))}
          />
        </>
      ) : (
        <p className="text-xs text-muted-foreground">Kendi hesabınızın durumunu ve rolünü buradan değiştiremezsiniz.</p>
      )}
    </div>
  );
}
