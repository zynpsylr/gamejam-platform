"use client";

import { usePathname } from "next/navigation";
import { EventSelector, type EventOption } from "@/components/shared/event-selector";

/** Etkinlik seçiciyi, URL'deki etkinliğe göre seçili gösterir. */
export function AdminEventSelector({ events }: { events: EventOption[] }) {
  const pathname = usePathname();
  const match = /^\/admin\/events\/([0-9a-f-]{36})/.exec(pathname);
  return <EventSelector events={events} selectedId={match?.[1]} />;
}
