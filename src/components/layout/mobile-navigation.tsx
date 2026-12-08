"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { PUBLIC_NAV, isActivePath } from "@/config/navigation";
import { cn } from "@/utils/cn";

/** Mobil menü: sağdan açılan panel. `accountSlot` oturum durumuna göre giriş/panel bağlantılarını taşır. */
export function MobileNavigation({ accountSlot }: { accountSlot: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <SheetPrimitive.Root open={open} onOpenChange={setOpen}>
      <SheetPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Menüyü aç">
          <Menu />
        </Button>
      </SheetPrimitive.Trigger>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <SheetPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-80 max-w-[88vw] flex-col border-l-2 border-secondary bg-background data-[state=open]:animate-in data-[state=open]:slide-in-from-right"
        >
          <div className="flex h-16 items-center justify-between border-b px-4">
            <SheetPrimitive.Title asChild>
              <div onClick={() => setOpen(false)}>
                <BrandLogo variant="compact" />
              </div>
            </SheetPrimitive.Title>
            <SheetPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Menüyü kapat">
                <X />
              </Button>
            </SheetPrimitive.Close>
          </div>
          <nav aria-label="Mobil menü" className="flex-1 overflow-y-auto px-2 py-4">
            <ul className="grid gap-1">
              {PUBLIC_NAV.map((item) => {
                if (!item.enabled) {
                  return (
                    <li key={item.href}>
                      <span aria-disabled="true" className="flex items-center justify-between px-3 py-3 text-muted-foreground/70">
                        {item.label}
                        <span className="text-xs">Yakında</span>
                      </span>
                    </li>
                  );
                }
                const active = isActivePath(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 border-l-4 px-3 py-3 font-medium",
                        active ? "border-primary bg-muted text-foreground" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="border-t p-4" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
            {accountSlot}
          </div>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
