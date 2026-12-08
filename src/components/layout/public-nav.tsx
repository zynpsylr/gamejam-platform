"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PUBLIC_NAV, isActivePath } from "@/config/navigation";
import { cn } from "@/utils/cn";

/** Masaüstü ana menü. Aktif sayfa altında piksel çubukla işaretlenir. */
export function PublicNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Ana menü" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {PUBLIC_NAV.map((item) => {
          if (!item.enabled) {
            return (
              <li key={item.href}>
                <span
                  aria-disabled="true"
                  title="Yakında"
                  className="flex cursor-not-allowed items-center gap-1.5 px-3 py-2 text-sm text-muted-foreground/70"
                >
                  {item.label}
                  <span className="sr-only">(yakında)</span>
                </span>
              </li>
            );
          }
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative block px-3 py-2 text-sm font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
                <span
                  aria-hidden
                  className={cn("absolute inset-x-3 -bottom-[13px] h-1 bg-primary transition-opacity", active ? "opacity-100" : "opacity-0")}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
