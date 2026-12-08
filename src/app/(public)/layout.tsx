import Link from "next/link";
import { Suspense } from "react";
import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { canAccessAdmin, getCurrentActor } from "@/lib/authorization";

async function SessionArea() {
  const actor = await getCurrentActor();
  if (!actor) {
    return (
      <Button asChild size="sm" variant="outline">
        <Link href="/login">Giriş yap</Link>
      </Button>
    );
  }
  return <UserMenu user={{ name: actor.name, email: actor.email, canAccessAdmin: await canAccessAdmin(actor) }} />;
}

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Suspense fallback={<div className="h-8 w-24" />}>
              <SessionArea />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
          <p>Balıkesir Üniversitesi · Oyun Geliştirme Kampı ve Game Jam</p>
        </div>
      </footer>
    </div>
  );
}
