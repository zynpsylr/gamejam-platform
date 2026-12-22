import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { CompetitionForm, ExtensionForm } from "@/components/forms/workspace-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getCompetitionAdmin } from "@/modules/competition/queries";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Yarışma yönetimi" };
const ACTION_LABELS: Record<string, string> = { "competition.updated": "Ayarlar güncellendi", "competition.extended": "Süre uzatıldı", "competition.theme_revealed": "Tema açıklandı" };

export default async function CompetitionAdminPage({ params }: PageProps<"/admin/events/[id]/competition">) {
  const id = uuidParamOr404((await params).id);
  const data = await or404(getCompetitionAdmin(await requireActor(), id));
  const archived = data.event.publishStatus === "ARCHIVED";
  const c = data.competition;
  return (
    <>
      <PageHeader title="Yarışma yönetimi" description={data.event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />
      <p className="mb-4 text-sm text-muted-foreground">
        Yarışma: {data.event.competitionStartsAt ? formatDateTime(data.event.competitionStartsAt) : "başlangıç yok"} – {data.event.competitionEndsAt ? formatDateTime(data.event.competitionEndsAt) : "bitiş yok"} · teslim {data.event.submissionDeadline ? formatDateTime(data.event.submissionDeadline) : "—"} · tema açıklanma {data.revealAt ? formatDateTime(data.revealAt) : "—"}{c?.revealNotifiedAt ? " (açıklandı, bildirim gönderildi)" : ""}. Tarihler etkinlik sayfasındaki “Kamp takvimi” sekmesinden girilir.
      </p>
      <section className="mb-10"><CompetitionForm eventId={id} disabled={archived} value={{ theme: c?.theme ?? null, themeDescription: c?.themeDescription ?? null, themeRevealAt: toLocalDateTimeInput(c?.themeRevealAt ?? null), rules: c?.rules ?? null, version: c?.version ?? 0 }} /></section>
      {data.event.competitionEndsAt && data.event.submissionDeadline ? (
        <section className="mb-10"><h2 className="mb-3 text-lg font-semibold">Süre uzatma</h2><ExtensionForm eventId={id} disabled={archived} ends={toLocalDateTimeInput(data.event.competitionEndsAt)} deadline={toLocalDateTimeInput(data.event.submissionDeadline)} /></section>
      ) : null}
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Takımların durumu</h2>
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Takım", "Üye", "Görevler", "Devlog", "Açık destek", "GitHub"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {data.teams.map((t) => (
                <tr key={t.id} className="border-b">
                  <td className="p-3"><Link href={"/team/" + t.id} className="underline">{t.name}</Link></td>
                  <td className="p-3">{t.members}</td>
                  <td className="p-3 tabular-nums">{t.tasks.done}/{t.tasks.total}</td>
                  <td className="p-3">{t.devlogs}</td>
                  <td className="p-3">{t.openSupport ? <Badge tone="warning">{t.openSupport}</Badge> : "0"}</td>
                  <td className="p-3">{t.githubUrl ? <a href={t.githubUrl} target="_blank" rel="noopener noreferrer" className="underline">Depo</a> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.teams.length ? <p className="p-4 text-sm text-muted-foreground">Henüz takım yok.</p> : null}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Değişiklik geçmişi</h2>
        <ul className="grid gap-1 text-sm">
          {data.history.map((h) => {
            const m = h.metadata as { reason?: string } | null;
            return <li key={h.id}>{formatDateTime(h.createdAt)} · {h.actor?.name ?? "Sistem"} · {ACTION_LABELS[h.action] ?? h.action}{m?.reason ? " · " + m.reason : ""}</li>;
          })}
          {!data.history.length ? <li className="text-muted-foreground">Değişiklik yok.</li> : null}
        </ul>
      </section>
    </>
  );
}
