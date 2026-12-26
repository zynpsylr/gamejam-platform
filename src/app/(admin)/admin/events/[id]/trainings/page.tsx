import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { CancelTrainingForm, TrainingForm } from "@/components/forms/training-forms";
import { TRAINING_STATUS_LABELS, TRAINING_STATUS_TONES } from "@/config/training";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getEventTrainingsAdmin } from "@/modules/trainings/queries";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Eğitim programı" };

const dayKey = (d: Date) => d.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", weekday: "long", day: "numeric", month: "long" });

export default async function EventTrainingsPage({ params }: PageProps<"/admin/events/[id]/trainings">) {
  const id = uuidParamOr404((await params).id);
  const { event, trainings, staff } = await or404(getEventTrainingsAdmin(await requireActor(), id));
  const archived = event.publishStatus === "ARCHIVED";
  // Takvim görünümü: eğitimler Türkiye saatine göre gün gün gruplanır.
  const days = new Map<string, typeof trainings>();
  for (const t of trainings) days.set(dayKey(t.startsAt), [...(days.get(dayKey(t.startsAt)) ?? []), t]);
  return (
    <>
      <PageHeader title="Eğitim programı" description={event.name} actions={<><Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link><Link href={"/admin/events/" + id + "/attendance"} className="text-sm underline">Yoklama raporu</Link></>} />
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Takvim</h2>
        {!trainings.length ? <p className="text-sm text-muted-foreground">Henüz eğitim eklenmedi.</p> : null}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...days].map(([day, list]) => (
            <div key={day} className="border bg-card p-4">
              <h3 className="mb-2 font-semibold">{day}</h3>
              <ul className="grid gap-2 text-sm">
                {list.map((t) => <li key={t.id}><span className="tabular-nums">{t.startsAt.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" })}–{t.endsAt.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" })}</span> · <a href={"#t-" + t.id} className="underline">{t.title}</a>{t.status === "CANCELLED" ? " (iptal)" : ""}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Yeni eğitim</h2>
        <TrainingForm eventId={id} staff={staff} disabled={archived} />
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Eğitimler ({trainings.length})</h2>
        <div className="grid gap-6">
          {trainings.map((t) => {
            const minutes = Math.round((t.endsAt.getTime() - t.startsAt.getTime()) / 60000);
            return (
              <details key={t.id} id={"t-" + t.id} className="border bg-card p-4">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  <span><span className="font-semibold">{t.title}</span> <span className="text-sm text-muted-foreground">· {formatDateTime(t.startsAt)} · planlanan {minutes} dk · {t.instructors.map((i) => i.user.name).join(", ") || "eğitmen yok"}</span></span>
                  <span className="flex gap-2"><Badge tone={TRAINING_STATUS_TONES[t.status]}>{TRAINING_STATUS_LABELS[t.status]}</Badge><Badge>{t._count.sessions} oturum · {t._count.materials} materyal · {t._count.feedback} değerlendirme</Badge></span>
                </summary>
                <div className="mt-4 grid gap-4">
                  <p className="text-sm"><Link href={"/trainings/" + t.id} className="underline">Eğitim sayfası</Link> · <Link href={"/trainings/" + t.id + "/attendance"} className="underline">Yoklama</Link></p>
                  {t.status !== "CANCELLED" ? (
                    <>
                      <TrainingForm eventId={id} staff={staff} disabled={archived} training={{ id: t.id, title: t.title, description: t.description, location: t.location, startsAt: toLocalDateTimeInput(t.startsAt), endsAt: toLocalDateTimeInput(t.endsAt), version: t.version, instructors: t.instructors }} />
                      <CancelTrainingForm eventId={id} trainingId={t.id} disabled={archived} />
                    </>
                  ) : null}
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </>
  );
}
