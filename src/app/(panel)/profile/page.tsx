import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { PasswordForm, PhotoForm, ProfileForm } from "@/components/forms/profile-forms";
import { requireActor } from "@/lib/authorization";
import { getOwnProfile } from "@/modules/users/queries";
import { formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Profilim" };

export default async function ProfilePage() {
  const profile = await getOwnProfile(await requireActor());
  return (
    <>
      <PageHeader title="Profilim" description={profile.email + " · üyelik " + formatDate(profile.createdAt) + ". E-posta adresi ve roller yalnızca yönetici tarafından değiştirilebilir."} />
      <div className="grid gap-6">
        <PhotoForm image={profile.image} />
        <ProfileForm profile={profile} />
        <PasswordForm />
      </div>
    </>
  );
}
