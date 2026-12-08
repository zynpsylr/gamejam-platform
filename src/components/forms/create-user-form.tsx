"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { createUserAction } from "@/modules/users/actions";
import { createUserSchema, type CreateUserInput } from "@/modules/users/schemas";
import { applyFieldErrors } from "@/components/forms/apply-field-errors";

type Created = { id: string; emailStatus: string; emailMessage: string };

export function CreateUserForm() {
  const [created, setCreated] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<CreateUserInput>({ resolver: zodResolver(createUserSchema), defaultValues: { name: "", email: "", isSystemAdmin: false } });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    const result = await createUserAction(values);
    if (!result.ok) {
      setError(result.error);
      applyFieldErrors(form, result.fieldErrors);
      return;
    }
    setCreated(result.data);
    form.reset();
  });

  const { errors, isSubmitting } = form.formState;
  return (
    <div className="grid max-w-xl gap-4">
      {created ? (
        <Alert tone={created.emailStatus === "sent" ? "success" : "warning"}>
          Kullanıcı oluşturuldu. {created.emailMessage}{" "}
          <Link href={`/admin/users/${created.id}`} className="font-medium underline">
            Kullanıcıyı görüntüle
          </Link>
        </Alert>
      ) : null}
      <FormMessage result={error ? { ok: false, error } : null} />
      <form onSubmit={onSubmit} noValidate className="grid gap-4 rounded-lg border bg-card p-5">
        <FormField id="name" label="Ad soyad" error={errors.name?.message}>
          <Input id="name" aria-invalid={!!errors.name} {...form.register("name")} />
        </FormField>
        <FormField id="email" label="E-posta" error={errors.email?.message}>
          <Input id="email" type="email" aria-invalid={!!errors.email} {...form.register("email")} />
        </FormField>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-primary" {...form.register("isSystemAdmin")} />
          <span>
            Sistem yöneticisi yap
            <span className="block text-xs text-muted-foreground">Tüm etkinliklere ve kullanıcı yönetimine erişir. Etkinlik rolleri etkinliğin Ekip sekmesinden atanır.</span>
          </span>
        </label>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Oluşturuluyor…" : "Kullanıcı oluştur"}
          </Button>
        </div>
      </form>
    </div>
  );
}
