"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Popover } from "radix-ui";
import { MarkAllReadButton, MarkReadButton } from "@/components/forms/announcement-forms";
import { Button } from "@/components/ui/button";
import { markNotificationReadAction } from "@/modules/announcements/actions";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";

export type BellNotifications = { unread: number; items: { id: string; title: string; body: string; link: string | null; readAt: Date | null; createdAt: Date }[] };

/** Üst çubuktaki bildirim zili: okunmamış sayısı ve son bildirimler. Tam liste /notifications sayfasındadır. */
export function NotificationBell({ unread, items }: BellNotifications) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const openItem = async (id: string, isRead: boolean) => {
    setOpen(false);
    if (!isRead && (await markNotificationReadAction(id).catch(() => null))?.ok) router.refresh();
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}>
          <Bell />
          {unread ? (
            <span aria-hidden className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-error px-1 text-[10px] leading-none font-semibold text-error-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          aria-label="Bildirimler"
          className="z-50 flex max-h-[min(28rem,var(--radix-popover-content-available-height))] w-[min(22rem,calc(100vw-1.5rem))] flex-col rounded-md border bg-popover text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <div className="flex min-h-12 items-center justify-between gap-2 border-b px-4 py-2">
            <p className="text-sm font-semibold">Bildirimler</p>
            {unread ? <MarkAllReadButton /> : null}
          </div>
          {items.length ? (
            <ul className="divide-y overflow-y-auto">
              {items.map((n) => (
                <li key={n.id} className={cn("flex items-start justify-between gap-2 px-4 py-3 text-sm", !n.readAt && "bg-primary/10")}>
                  <div className="min-w-0">
                    <p className={n.readAt ? undefined : "font-semibold"}>
                      {n.link ? <Link href={n.link} onClick={() => openItem(n.id, !!n.readAt)} className="hover:underline">{n.title}</Link> : n.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                  </div>
                  {n.readAt ? null : <MarkReadButton id={n.id} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">Henüz bildirim yok.</p>
          )}
          <Link href="/notifications" onClick={() => setOpen(false)} className="border-t px-4 py-2.5 text-center text-sm font-medium text-link hover:underline">
            Tümünü gör
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
