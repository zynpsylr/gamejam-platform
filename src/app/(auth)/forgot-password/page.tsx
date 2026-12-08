import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";

export const metadata: Metadata = { title: "Şifremi unuttum" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Şifremi unuttum</h1>
      <p className="mb-5 text-sm text-muted-foreground">Hesabınızın e-posta adresini girin, size sıfırlama bağlantısı gönderelim.</p>
      <ForgotPasswordForm />
    </>
  );
}
