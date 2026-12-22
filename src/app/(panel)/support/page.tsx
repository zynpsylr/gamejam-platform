import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { SupportReplyForm } from "@/components/forms/workspace-forms";
import { requireActor } from "@/lib/authorization";
import { getMySupportQueue } from "@/modules/workspace/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Destek talepleri" };
const LABELS = { OPEN: "Açık", ANSWERED: "Yanıtlandı", CLOSED: "Kapalı" } as const;
const TONES = { OPEN: "warning", ANSWERED: "success", CLOSED: "neutral" } as const;

export default async function SupportQueuePage() {
  const requests = await getMySupportQueue(await requireActor());
  return (
    <>
      <PageHeader title="Destek talepleri" description="Sana atanmış ve eğitmen seçilmeden açılmış takım talepleri." />
      {!requests.length ? <EmptyState title="Destek talebi yok" description="Takımlar destek istediğinde burada görünür ve e-posta alırsın." /> : null}
      <ul className="grid gap-4">
        {requests.map((r) => (
          <li key={r.id} className="border bg-card p-4 text-sm">
            <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{r.title}</span><Badge tone={TONES[r.status]}>{LABELS[r.status]}</Badge><span className="text-xs text-muted-foreground"><Link href={"/team/" + r.team.id} className="underline">{r.team.name}</Link> · {r.team.event.name} · {r.instructor ? "sana atandı" : "tüm eğitmenler"} · {formatDateTime(r.createdAt)}</span></p>
            <p className="mt-1 whitespace-pre-line">{r.description}</p>
            {r.replies.map((rep) => <div key={rep.id} className="mt-2 border-l-4 border-primary pl-3"><p className="whitespace-pre-line">{rep.body}</p><p className="text-xs text-muted-foreground">{rep.author?.name ?? "—"} · {formatDateTime(rep.createdAt)}</p></div>)}
            {r.status !== "CLOSED" ? <div className="mt-3"><SupportReplyForm teamId={r.team.id} requestId={r.id} /></div> : null}
          </li>
        ))}
      </ul>
    </>
  );
}
