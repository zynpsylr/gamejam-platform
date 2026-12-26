import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { INSTRUCTOR_ROLE_LABELS, TRAINING_STATUS_LABELS, TRAINING_STATUS_TONES } from "@/config/training";
import { TrainingCalendar } from "@/components/training/training-calendar";
import { parseMonth } from "@/utils/calendar";
import { requireActor } from "@/lib/authorization";
import { listMyTrainings } from "@/modules/trainings/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Eğitimlerim" };

export default async function MyTrainingsPage({ searchParams }: PageProps<"/trainings">) {
  const actor = await requireActor();
  const trainings = await listMyTrainings(actor);
  const now = new Date();
  const { month } = await searchParams;
  const upcoming = trainings.filter((t) => t.endsAt >= now && t.status !== "CANCELLED");
  const past = trainings.filter((t) => !upcoming.includes(t));
  return (
    <>
      <PageHeader title="Eğitimlerim" description="Katıldığın veya verdiğin eğitimler. Saatler Türkiye saatiyle gösterilir." />
      {!trainings.length ? <EmptyState title="Henüz eğitim yok" description="Yer aldığın etkinliğin eğitim programı yayınlandığında burada görünür." /> : null}
      {trainings.length ? <TrainingCalendar month={parseMonth(month, now)} now={now} basePath="/trainings" items={trainings.map((t) => ({ id: t.id, title: t.title, startsAt: t.startsAt, endsAt: t.endsAt, cancelled: t.status === "CANCELLED", href: "/trainings/" + t.id }))} /> : null}
      {[["Yaklaşan ve süren", upcoming], ["Geçmiş ve iptal edilen", past]].map(([title, list]) =>
        (list as typeof trainings).length ? (
          <section key={title as string} className="mb-8">
            <h2 className="mb-3 text-lg font-semibold">{title as string}</h2>
            <ul className="grid gap-3">
              {(list as typeof trainings).map((t) => {
                const mine = t.instructors.find((i) => i.user.id === actor.id);
                return (
                  <li key={t.id} className="relative flex flex-col gap-2 border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <Link href={"/trainings/" + t.id} className="font-semibold text-link underline after:absolute after:inset-0">{t.title}</Link>
                      <p className="text-sm text-muted-foreground">{t.event.name} · {formatDateTime(t.startsAt)} – {formatDateTime(t.endsAt)}{t.location ? " · " + t.location : ""}</p>
                      <p className="text-xs text-muted-foreground">{t.instructors.map((i) => i.user.name).join(", ") || "Eğitmen atanmadı"}</p>
                    </div>
                    <div className="flex gap-2">
                      {mine ? <Badge tone="primary">{INSTRUCTOR_ROLE_LABELS[mine.role]}</Badge> : null}
                      <Badge tone={TRAINING_STATUS_TONES[t.status]}>{TRAINING_STATUS_LABELS[t.status]}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
    </>
  );
}
