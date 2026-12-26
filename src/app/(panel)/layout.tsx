import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell, type NavSection } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { LoadingState } from "@/components/shared/states";
import { canAccessAdmin, getCurrentActor } from "@/lib/authorization";
import { listMyMemberships } from "@/modules/events/queries";
import { getUnreadNotificationCount } from "@/modules/announcements/queries";

async function PanelGate({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login?next=/dashboard");
  const [admin, memberships, unread] = await Promise.all([canAccessAdmin(actor), listMyMemberships(actor), getUnreadNotificationCount(actor)]);
  // Menü role göre şekillenir; bu yalnızca kolaylıktır, erişim her sayfada sunucuda yeniden kontrol edilir.
  const roles = new Set(memberships.map((m) => m.role));
  const instructor = roles.has("INSTRUCTOR") || roles.has("ASSISTANT_INSTRUCTOR");
  const items: NavSection["items"] = [{ href: "/dashboard", label: "Panelim", icon: "dashboard", exact: true }, { href: "/notifications", label: unread ? `Bildirimler (${unread})` : "Bildirimler", icon: "bell" }];
  if (memberships.length) items.push({ href: "/trainings", label: "Eğitimlerim", icon: "trainings" }, { href: "/uploads", label: "Medya paylaş", icon: "media" });
  if (roles.has("PARTICIPANT")) items.push({ href: "/team", label: "Takımım ve Game Jam", icon: "team" });
  if (roles.has("JURY")) items.push({ href: "/jury", label: "Jüri değerlendirmesi", icon: "jury" });
  if (instructor) items.push({ href: "/support", label: "Destek talepleri", icon: "support" }, { href: "/payments", label: "Hakedişlerim", icon: "payments" });
  items.push({ href: "/certificates", label: "Belgelerim", icon: "certificate" }, { href: "/profile", label: "Profilim", icon: "profile" });
  const sections: NavSection[] = [{ items }];
  if (admin) sections.push({ title: "Yönetim", items: [{ href: "/admin", label: "Yönetim paneli", icon: "gauge" }] });
  return (
    <AppShell sections={sections} user={{ name: actor.name, email: actor.email, canAccessAdmin: admin }} homeHref="/dashboard">
      {children}
    </AppShell>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider area="panel">
      <Suspense fallback={<LoadingState />}>
        <PanelGate>{children}</PanelGate>
      </Suspense>
    </ThemeProvider>
  );
}
