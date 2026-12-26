import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { AdminEventSelector } from "@/components/layout/admin-event-selector";
import { AppShell, type NavSection } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { LoadingState } from "@/components/shared/states";
import { canAccessAdmin, getCurrentActor, isSystemAdmin } from "@/lib/authorization";
import { getNotificationPreview } from "@/modules/announcements/queries";
import { listEventOptions } from "@/modules/events/queries";
import { canManageInventory } from "@/modules/resources/service";

async function AdminGate({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login?next=/admin");
  if (!(await canAccessAdmin(actor))) notFound();

  const sections: NavSection[] = [
    {
      items: [
        { href: "/admin", label: "Genel bakış", icon: "gauge", exact: true },
        { href: "/admin/events", label: "Etkinlikler", icon: "events" },
        { href: "/admin/reports", label: "Raporlar", icon: "reports" },
        ...(isSystemAdmin(actor) ? [{ href: "/admin/users", label: "Kullanıcılar", icon: "users" } as const, { href: "/admin/email-templates", label: "E-posta şablonları", icon: "mail" } as const, { href: "/admin/audit", label: "Denetim kaydı", icon: "audit" } as const] : []),
        ...(canManageInventory(actor) ? [{ href: "/admin/inventory", label: "Envanter", icon: "inventory" } as const] : []),
      ],
    },
    { title: "Hesabım", items: [{ href: "/dashboard", label: "Kullanıcı paneli", icon: "dashboard" }] },
  ];
  const [events, notifications] = await Promise.all([listEventOptions(actor), getNotificationPreview(actor)]);

  return (
    <AppShell
      sections={sections}
      user={{ name: actor.name, email: actor.email, canAccessAdmin: true }}
      notifications={notifications}
      homeHref="/admin"
      topbar={<AdminEventSelector events={events} />}
    >
      {children}
    </AppShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider area="panel">
      <Suspense fallback={<LoadingState />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </ThemeProvider>
  );
}
