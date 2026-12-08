import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell, type NavSection } from "@/components/layout/app-shell";
import { LoadingState } from "@/components/shared/states";
import { canAccessAdmin, getCurrentActor } from "@/lib/authorization";

async function PanelGate({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login?next=/dashboard");
  const admin = await canAccessAdmin(actor);
  // Menüler role göre genişleyecek (eğitimler, yoklama, takım…); erişim kontrolü yine sunucuda yapılır.
  const sections: NavSection[] = [{ items: [{ href: "/dashboard", label: "Panelim", icon: "dashboard", exact: true }] }];
  if (admin) sections.push({ title: "Yönetim", items: [{ href: "/admin", label: "Yönetim paneli", icon: "gauge" }] });
  return (
    <AppShell sections={sections} user={{ name: actor.name, email: actor.email, canAccessAdmin: admin }} homeHref="/dashboard">
      {children}
    </AppShell>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState />}>
      <PanelGate>{children}</PanelGate>
    </Suspense>
  );
}
