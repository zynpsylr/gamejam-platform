"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";

const schema = z.object({ email: z.email("Geçerli bir e-posta girin.") });
type Values = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const [state, setState] = useState<"idle" | "done" | "error" | "limited">("idle");
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = form.handleSubmit(async ({ email }) => {
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    if (!error) setState("done");
    else setState(error.status === 429 ? "limited" : "error");
  });

  if (state === "done") {
    return (
      <div className="grid gap-4">
        <Alert tone="success">Bu e-posta adresiyle kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi. Bağlantı 1 saat geçerlidir.</Alert>
        <Link href="/login" className="text-center text-sm text-primary hover:underline">
          Girişe dön
        </Link>
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {state === "error" ? <Alert tone="danger">İstek gönderilemedi. Lütfen tekrar deneyin.</Alert> : null}
      {state === "limited" ? <Alert tone="danger">Çok fazla istek yapıldı. Birkaç dakika sonra tekrar deneyin.</Alert> : null}
      <FormField id="email" label="E-posta" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register("email")} />
      </FormField>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}
      </Button>
      <Link href="/login" className="text-center text-sm text-primary hover:underline">
        Girişe dön
      </Link>
    </form>
  );
}
