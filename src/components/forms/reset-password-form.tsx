"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";

const MIN = 10;
const schema = z
  .object({
    password: z.string().min(MIN, `Şifre en az ${MIN} karakter olmalı.`).max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Şifreler eşleşmiyor." });
type Values = z.infer<typeof schema>;

/** Şifre sıfırlama ve hesap aktivasyonu (ilk şifre belirleme) aynı tek kullanımlık token akışını kullanır. */
export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const activation = searchParams.get("activate") === "1";
  const [state, setState] = useState<"idle" | "done" | "invalid" | "error">(token ? "idle" : "invalid");
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });

  const onSubmit = form.handleSubmit(async ({ password }) => {
    if (!token) return;
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (!error) setState("done");
    else setState(error.status === 400 ? "invalid" : "error");
  });

  if (state === "done") {
    return (
      <div className="grid gap-4">
        <Alert tone="success">{activation ? "Hesabınız etkinleştirildi." : "Şifreniz güncellendi."} Yeni şifrenizle giriş yapabilirsiniz.</Alert>
        <Button asChild>
          <Link href="/login">Giriş yap</Link>
        </Button>
      </div>
    );
  }
  if (state === "invalid") {
    return (
      <div className="grid gap-4">
        <Alert tone="danger">Bağlantı geçersiz veya süresi dolmuş. Bağlantılar yalnızca bir kez kullanılabilir.</Alert>
        <Link href={activation ? "/login" : "/forgot-password"} className="text-center text-sm text-primary hover:underline">
          {activation ? "Yeni aktivasyon bağlantısı için yöneticinize başvurun" : "Yeni bağlantı iste"}
        </Link>
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <h1 className="text-lg font-semibold">{activation ? "Hesabınızı etkinleştirin" : "Yeni şifre belirleyin"}</h1>
      {state === "error" ? <Alert tone="danger">İşlem tamamlanamadı. Lütfen tekrar deneyin.</Alert> : null}
      <FormField id="password" label="Yeni şifre" error={errors.password?.message} hint={`En az ${MIN} karakter.`}>
        <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...form.register("password")} />
      </FormField>
      <FormField id="confirm" label="Yeni şifre (tekrar)" error={errors.confirm?.message}>
        <Input id="confirm" type="password" autoComplete="new-password" aria-invalid={!!errors.confirm} {...form.register("confirm")} />
      </FormField>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Kaydediliyor…" : activation ? "Şifremi belirle" : "Şifreyi güncelle"}
      </Button>
    </form>
  );
}
