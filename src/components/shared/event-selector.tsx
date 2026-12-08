"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/select";

export type EventOption = { id: string; name: string; year: number };

/** Yönetim panelinde etkinlik seçimi. Seçilen etkinliğin yönetim sayfasına gider. */
export function EventSelector({ events, selectedId }: { events: EventOption[]; selectedId?: string }) {
  const router = useRouter();
  if (events.length === 0) return null;
  return (
    <div className="w-full max-w-64">
      <label htmlFor="event-selector" className="sr-only">
        Etkinlik seç
      </label>
      <Select
        id="event-selector"
        value={selectedId ?? ""}
        onChange={(e) => {
          if (e.target.value) router.push(`/admin/events/${e.target.value}`);
        }}
      >
        <option value="">Etkinlik seçin…</option>
        {events.map((event) => (
          <option key={event.id} value={event.id}>
            {event.name} ({event.year})
          </option>
        ))}
      </Select>
    </div>
  );
}
