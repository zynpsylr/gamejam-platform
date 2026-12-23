import Link from "next/link";
import { Suspense } from "react";
import { LayoutDashboard, LogIn, Settings2 } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Container } from "@/components/layout/container";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { PublicNav } from "@/components/layout/public-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { canAccessAdmin, getCurrentActor } from "@/lib/authorization";

/** Oturum durumunu mevcut kimlik doğrulama sisteminden okuyup masaüstü ve mobil hesap alanını çizer. */
async function HeaderAccount() {
  const actor = await getCurrentActor();
  if (!actor) {
    return (
      <>
        <Button asChild variant="pixel" size="sm" className="hidden md:inline-flex">
          <Link href="/login">
            <LogIn /> Giriş Yap
          </Link>
        </Button>
        <MobileNavigation
          accountSlot={
            <Button asChild variant="pixel" className="w-full">
              <Link href="/login">
                <LogIn /> Giriş Yap
              </Link>
            </Button>
          }
        />
      </>
    );
  }
  const admin = await canAccessAdmin(actor);
  return (
    <>
      <div className="hidden md:block">
        <UserMenu user={{ name: actor.name, email: actor.email, canAccessAdmin: admin }} />
      </div>
      <MobileNavigation
        accountSlot={
          <div className="grid gap-2">
            <div className="px-1 pb-2">
              <p className="font-medium">{actor.name}</p>
              <p className="truncate text-sm text-muted-foreground">{actor.email}</p>
            </div>
            <Button asChild variant="pixel" className="w-full">
              <Link href="/dashboard">
                <LayoutDashboard /> Panelim
              </Link>
            </Button>
            {admin ? (
              <Button asChild variant="outline" className="w-full">
                <Link href="/admin">
                  <Settings2 /> Yönetim paneli
                </Link>
              </Button>
            ) : null}
            <SignOutButton className="w-full" />
          </div>
        }
      />
    </>
  );
}

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <Container className="flex h-16 items-center justify-between gap-4">
        <BrandLogo />
        <Suspense fallback={<div className="hidden md:block" aria-hidden />}><PublicNav /></Suspense>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Suspense fallback={<div className="h-8 w-9 md:w-28" aria-hidden />}>
            <HeaderAccount />
          </Suspense>
        </div>
      </Container>
      <div aria-hidden className="level-strip" />
    </header>
  );
}
