"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton } from "@/components/forms/training-forms";
import { ImageUpload } from "@/components/forms/image-upload";
import { changeOwnPasswordAction, revokeOtherSessionsAction, revokeOwnSessionAction, updateOwnPhotoAction, updateOwnProfileAction } from "@/modules/users/actions";

type Profile = { name: string; phone: string | null; githubUrl: string | null; portfolioUrl: string | null; bio: string | null };

export function ProfileForm({ profile }: { profile: Profile }) {
  return (
    <AdminForm
      label="Profili kaydet"
      submit={(d) => updateOwnProfileAction({ name: d.get("name"), phone: d.get("phone"), githubUrl: d.get("githubUrl"), portfolioUrl: d.get("portfolioUrl"), bio: d.get("bio") })}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id="profile-name" label="Ad soyad"><Input id="profile-name" name="name" required minLength={2} maxLength={120} defaultValue={profile.name} autoComplete="name" /></FormField>
        <FormField id="profile-phone" label="Telefon (isteğe bağlı)" hint="Yalnızca etkinlik organizatörleri görür."><Input id="profile-phone" name="phone" type="tel" maxLength={24} defaultValue={profile.phone ?? ""} autoComplete="tel" /></FormField>
        <FormField id="profile-github" label="GitHub profili (isteğe bağlı)"><Input id="profile-github" name="githubUrl" type="url" maxLength={500} placeholder="https://github.com/kullanici" defaultValue={profile.githubUrl ?? ""} /></FormField>
        <FormField id="profile-portfolio" label="Portfolyo (isteğe bağlı)"><Input id="profile-portfolio" name="portfolioUrl" type="url" maxLength={500} placeholder="https://…" defaultValue={profile.portfolioUrl ?? ""} /></FormField>
      </div>
      <FormField id="profile-bio" label="Kısa tanıtım (isteğe bağlı)"><Textarea id="profile-bio" name="bio" rows={3} maxLength={1000} defaultValue={profile.bio ?? ""} /></FormField>
    </AdminForm>
  );
}

export function PhotoForm({ image }: { image: string | null }) {
  return (
    <div className="border bg-card p-5">
      <ImageUpload id="profile-photo" label="Profil fotoğrafı" hint="Yalnızca bir etkinliğin herkese açık ekibindeysen sitede görünür." value={image} action={updateOwnPhotoAction} />
    </div>
  );
}

export function RevokeSessionButton({ sessionId }: { sessionId: string }) {
  return <ActionButton action={() => revokeOwnSessionAction(sessionId)} label="Oturumu kapat" />;
}
export function RevokeOtherSessionsButton() {
  return <ActionButton action={() => revokeOtherSessionsAction()} label="Diğer tüm oturumları kapat" confirm={{ title: "Diğer oturumlar kapatılsın mı?", description: "Bu cihaz dışında açık olan bütün oturumların hemen sonlanır." }} />;
}

export function PasswordForm() {
  return (
    <AdminForm label="Şifreyi değiştir" submit={(d) => changeOwnPasswordAction({ currentPassword: d.get("current"), newPassword: d.get("next"), confirm: d.get("confirm") })}>
      <h2 className="font-semibold">Şifre değiştir</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField id="pw-current" label="Mevcut şifre"><Input id="pw-current" name="current" type="password" required autoComplete="current-password" /></FormField>
        <FormField id="pw-next" label="Yeni şifre (en az 10 karakter)"><Input id="pw-next" name="next" type="password" required minLength={10} maxLength={128} autoComplete="new-password" /></FormField>
        <FormField id="pw-confirm" label="Yeni şifre (tekrar)"><Input id="pw-confirm" name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" /></FormField>
      </div>
    </AdminForm>
  );
}
