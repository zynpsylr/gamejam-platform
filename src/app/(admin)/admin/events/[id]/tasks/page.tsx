import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { OrgTaskForm, OrgTaskStatusButtons } from "@/components/forms/operations-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getOrgTasks } from "@/modules/resources/queries";
import { ORG_TASK_PRIORITY_LABELS, ORG_TASK_STATUS_LABELS } from "@/modules/resources/schemas";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Organizasyon görevleri" };

export default async function OrgTasksPage({ params, searchParams }: PageProps<"/admin/events/[id]/tasks">) {
  const id = uuidParamOr404((await params).id);
  const actor = await requireActor();
  const { event, tasks, organizers } = await or404(getOrgTasks(actor, id));
  const now = new Date();
  const mine = (await searchParams).bana === "1";
  const shown = mine ? tasks.filter((t) => t.assigneeId === actor.id) : tasks;
  const archived = event.publishStatus === "ARCHIVED";
  return (
    <>
      <PageHeader title="Organizasyon görevleri" description={event.name} actions={<><Link href={`/admin/events/${id}/tasks${mine ? "" : "?bana=1"}`} className="text-sm underline">{mine ? "Tüm görevler" : "Bana atananlar"}</Link><Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link></>} />
      <div className="mb-6"><OrgTaskForm eventId={id} organizers={organizers} disabled={archived} /></div>
      <ul className="grid gap-3">
        {shown.map((t) => {
          const late = t.dueAt && t.dueAt < now && t.status !== "DONE" && t.status !== "CANCELLED";
          return (
            <li key={t.id} className="grid gap-2 border bg-card p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <strong className={t.status === "DONE" || t.status === "CANCELLED" ? "line-through" : ""}>{t.title}</strong>
                <Badge tone={t.status === "DONE" ? "success" : t.status === "CANCELLED" ? "neutral" : undefined}>{ORG_TASK_STATUS_LABELS[t.status]}</Badge>
                {t.priority === "HIGH" ? <Badge tone="danger">{ORG_TASK_PRIORITY_LABELS.HIGH}</Badge> : null}
                {late ? <Badge tone="danger">Gecikti</Badge> : null}
              </div>
              <p className="text-muted-foreground">{t.assignee?.name ?? "Atanmadı"}{t.dueAt ? " · son tarih " + formatDateTime(t.dueAt) : ""}</p>
              {t.description ? <p className="whitespace-pre-line">{t.description}</p> : null}
              <OrgTaskStatusButtons eventId={id} taskId={t.id} status={t.status} version={t.version} disabled={archived} />
              <details><summary className="cursor-pointer text-muted-foreground">Düzenle</summary><div className="mt-2"><OrgTaskForm eventId={id} organizers={organizers} disabled={archived} task={{ ...t, dueAt: toLocalDateTimeInput(t.dueAt) }} /></div></details>
            </li>
          );
        })}
      </ul>
      {!shown.length ? <p className="text-sm text-muted-foreground">Görev yok.</p> : null}
    </>
  );
}
