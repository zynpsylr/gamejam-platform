import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/forms/login-form";

export const metadata: Metadata = { title: "Giriş" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Giriş yap</h1>
      <p className="mb-5 text-sm text-muted-foreground">Organizatör, eğitmen, jüri ve katılımcılar için ortak giriş.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
