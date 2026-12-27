import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { DemoLogin } from "@/components/forms/demo-login";
import { LoginForm } from "@/components/forms/login-form";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Giriş" };

/** Ayar derleme anında değil, istek anında okunur. */
async function DemoLoginBox() {
  await connection();
  return env().DEMO_LOGIN ? <DemoLogin /> : null;
}

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Giriş yap</h1>
      <p className="mb-5 text-sm text-muted-foreground">Organizatör, eğitmen, jüri ve katılımcılar için ortak giriş.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
      <Suspense>
        <DemoLoginBox />
      </Suspense>
    </>
  );
}
