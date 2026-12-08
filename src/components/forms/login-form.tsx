"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";

const schema = z.object({
  email: z.email("Geçerli bir e-posta girin."),
  password: z.string().min(1, "Şifrenizi girin."),
});
type Values = z.infer<typeof schema>;

/** Yalnızca uygulama içi göreli yollara yönlendir (açık yönlendirme koruması). */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    const { error: authError } = await authClient.signIn.email({ email: values.email, password: values.password });
    if (authError) {
      if (authError.status === 429) setError("Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.");
      else if (authError.status === 403) setError("Hesabınız aktif değil. Lütfen yöneticinizle iletişime geçin.");
      else setError("E-posta veya şifre hatalı.");
      return;
    }
    router.push(safeNext(searchParams.get("next")));
    router.refresh();
  });

  const { errors, isSubmitting } = form.formState;
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <FormField id="email" label="E-posta" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register("email")} />
      </FormField>
      <FormField id="password" label="Şifre" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...form.register("password")} />
      </FormField>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Giriş yapılıyor…" : "Giriş yap"}
      </Button>
      <Link href="/forgot-password" className="text-center text-sm text-primary hover:underline">
        Şifremi unuttum
      </Link>
    </form>
  );
}
