import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { PasswordForm, PhotoForm, ProfileForm, RevokeOtherSessionsButton, RevokeSessionButton } from "@/components/forms/profile-forms";
import { Badge } from "@/components/ui/badge";
import { getCurrentSessionId, requireActor } from "@/lib/authorization";
import { getOwnProfile, listOwnSessions } from "@/modules/users/queries";
import { formatDate, formatDateTime } from "@/utils/format";
import { formatIpAddress } from "@/utils/ip-address";

export const metadata: Metadata = { title: "Profilim" };

export default async function ProfilePage() {
  const actor = await requireActor();
  const [profile, sessions] = await Promise.all([getOwnProfile(actor), getCurrentSessionId().then((current) => listOwnSessions(actor, current))]);
  return (
    <>
      <PageHeader title="Profilim" description={profile.email + " · üyelik " + formatDate(profile.createdAt) + ". E-posta adresi ve roller yalnızca yönetici tarafından değiştirilebilir."} />
      <div className="grid gap-6">
        <PhotoForm image={profile.image} />
        <ProfileForm profile={profile} />
        <PasswordForm />
        <section aria-labelledby="oturumlar" className="border bg-card p-5">
          <h2 id="oturumlar" className="font-semibold">Açık oturumlar</h2>
          <p className="mb-3 text-sm text-muted-foreground">Tanımadığın bir cihaz görürsen oturumunu kapat ve şifreni değiştir.</p>
          <ul className="divide-y border-y text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="flex items-center gap-2 font-medium">{s.device}{s.isCurrent ? <Badge tone="success">Bu cihaz</Badge> : null}</p>
                  <p className="text-xs text-muted-foreground">Giriş: {[formatDateTime(s.createdAt), formatIpAddress(s.ipAddress)].filter(Boolean).join(" · ")}</p>
                </div>
                {s.isCurrent ? null : <RevokeSessionButton sessionId={s.id} />}
              </li>
            ))}
          </ul>
          {sessions.length > 1 ? <div className="mt-4"><RevokeOtherSessionsButton /></div> : null}
        </section>
      </div>
    </>
  );
}
