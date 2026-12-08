import type { Metadata } from "next";
import { CreateEventForm } from "@/components/forms/event-forms";
import { PageHeader } from "@/components/shared/page-header";
import { requireActor } from "@/lib/authorization";
import { systemAdminOr404 } from "@/lib/route";
import { listEventOptions } from "@/modules/events/queries";

export const metadata: Metadata = { title: "Yeni etkinlik" };

export default async function NewEventPage({ searchParams }: PageProps<"/admin/events/new">) {
  const actor = await requireActor();
  systemAdminOr404(actor);
  const { copyFrom } = await searchParams;
  const events = await listEventOptions(actor);
  return (
    <>
      <PageHeader
        title="Yeni etkinlik"
        description="Etkinlik taslak olarak oluşturulur. Tarihleri girip yayınlayana kadar herkese açık sitede görünmez."
      />
      <CreateEventForm events={events} defaultCopyFrom={typeof copyFrom === "string" ? copyFrom : ""} defaultYear={new Date().getFullYear()} />
    </>
  );
}
