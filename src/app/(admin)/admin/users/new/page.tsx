import type { Metadata } from "next";
import { CreateUserForm } from "@/components/forms/create-user-form";
import { PageHeader } from "@/components/shared/page-header";
import { requireActor } from "@/lib/authorization";
import { systemAdminOr404 } from "@/lib/route";

export const metadata: Metadata = { title: "Kullanıcı oluştur" };

export default async function NewUserPage() {
  systemAdminOr404(await requireActor());
  return (
    <>
      <PageHeader title="Kullanıcı oluştur" description="Kullanıcıya şifresini belirlemesi için 72 saat geçerli, tek kullanımlık bir aktivasyon bağlantısı gönderilir." />
      <CreateUserForm />
    </>
  );
}
