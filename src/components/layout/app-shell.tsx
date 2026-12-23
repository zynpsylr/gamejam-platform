"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Award, ChartBar, Package, Images, Bell, Mail, CalendarRange, Gauge, GraduationCap, LayoutDashboard, LifeBuoy, Scale, Menu, UserRound, Users, UsersRound, Wallet, type LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu, type MenuUser } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/utils/cn";

/** Sunucudan istemciye ikon bileşeni geçirilemediği için ikonlar adla seçilir. */
const ICONS = { dashboard: LayoutDashboard, gauge: Gauge, events: CalendarRange, users: Users, trainings: GraduationCap, payments: Wallet, profile: UserRound, team: UsersRound, support: LifeBuoy, jury: Scale, bell: Bell, mail: Mail, media: Images, certificate: Award, inventory: Package, reports: ChartBar } satisfies Record<string, LucideIcon>;

/** Menü ikonlarının seviye rengi; ilgili aşamanın rengiyle uyumludur (docs/DESIGN_SYSTEM.md §16). */
const ICON_TONES: Record<keyof typeof ICONS, string> = { dashboard: "tone-cyan", gauge: "tone-cyan", events: "tone-orange", users: "tone-violet", trainings: "tone-orange", payments: "tone-lime", profile: "tone-violet", team: "tone-pink", support: "tone-pink", jury: "tone-lime", bell: "tone-orange", mail: "tone-cyan", media: "tone-pink", certificate: "tone-lime", inventory: "tone-violet", reports: "tone-cyan" };

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };
export type NavSection = { title?: string; items: NavItem[] };

function Nav({ sections, onNavigate }: { sections: NavSection[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-5 px-3 py-4" aria-label="Ana menü">
      {sections.map((section, index) => (
        <div key={section.title ?? index} className="flex flex-col gap-0.5">
          {section.title ? <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">{section.title}</p> : null}
          {section.items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors",
                  active ? "bg-primary/12 font-medium text-link" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className={cn("size-4 text-tone-text", ICON_TONES[item.icon])} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Kullanıcı ve yönetim panelleri için ortak kabuk: sidebar (mobilde açılır), üst bar, kullanıcı menüsü. */
export function AppShell({
  sections,
  user,
  homeHref,
  topbar,
  sidebarFooter,
  children,
}: {
  sections: NavSection[];
  user: MenuUser;
  homeHref: string;
  topbar?: ReactNode;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-sidebar lg:flex">
        <div className="flex h-14 items-center border-b px-4">
          <BrandLogo href={homeHref} variant="compact" />
        </div>
        <div className="flex-1 overflow-y-auto">
          <Nav sections={sections} />
        </div>
        {sidebarFooter ? <div className="border-t p-3">{sidebarFooter}</div> : null}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menüyü aç">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetTitle className="flex h-14 items-center border-b px-4">
                <BrandLogo href={homeHref} variant="compact" />
              </SheetTitle>
              <div className="flex-1 overflow-y-auto">
                <Nav sections={sections} onNavigate={() => setOpen(false)} />
              </div>
              {sidebarFooter ? <div className="border-t p-3">{sidebarFooter}</div> : null}
            </SheetContent>
          </Sheet>
          <div className="flex min-w-0 flex-1 items-center gap-3">{topbar}</div>
          <ThemeToggle />
          <UserMenu user={user} />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
