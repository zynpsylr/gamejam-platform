import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { OverrideFinalForm, PublicationForm } from "@/components/forms/game-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getEventGamesAdmin } from "@/modules/games/queries";
import { PUBLISH_LABELS, PUBLISH_TONES } from "@/modules/games/schemas";
import { formatBytes, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Oyun teslimleri" };

export default async function GamesAdminPage({ params }: PageProps<"/admin/events/[id]/games">) {
  const id = uuidParamOr404((await params).id);
  const data = await or404(getEventGamesAdmin(await requireActor(), id));
  const { stats, window } = data;
  return (
    <>
      <PageHeader title="Oyun teslimleri" description={data.event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />
      <dl className="mb-6 grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
        {[["Takım", stats.teams], ["Teslim edildi", stats.submitted], ["Taslak", stats.drafts], ["Kayıt yok", stats.missing], ["Yayında", stats.published]].map(([label, value]) => (
          <div key={label} className="border bg-card p-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-display text-2xl tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <p className="mb-8 text-sm text-muted-foreground">
        Teslim penceresi: {window.opensAt ? formatDateTime(window.opensAt) : "—"} – {window.deadline ? formatDateTime(window.deadline) : "—"} ({window.open ? "açık" : window.closed ? "kapandı" : "henüz açılmadı"}).
        {window.juryStarted ? " Jüri değerlendirmesi başladı; nihai sürümler kesinleşti." : " Jüri başlayana kadar nihai sürüm gerekçeyle değiştirilebilir."}
      </p>
      <ul className="grid gap-6">
        {data.teams.map((t) => {
          const g = t.game;
          const final = g?.versions.find((v) => v.id === g.finalVersionId);
          return (
            <li key={t.id} className="border bg-card p-5" aria-labelledby={"team-" + t.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id={"team-" + t.id} className="text-lg font-semibold">{g?.title ?? "Oyun kaydı yok"}</h2>
                  <p className="text-sm text-muted-foreground"><Link href={"/team/" + t.id + "/game"} className="underline">{t.name}</Link>{g?.engine ? " · " + g.engine : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {g ? <Badge tone={g.submittedAt ? "success" : "warning"}>{g.submittedAt ? `Teslim: ${final?.number}. sürüm` : "Taslak"}</Badge> : <Badge>Kayıt yok</Badge>}
                  {g ? <Badge tone={PUBLISH_TONES[g.publishStatus]}>{PUBLISH_LABELS[g.publishStatus]}</Badge> : null}
                </div>
              </div>
              {g ? (
                <>
                  <p className="mt-2 text-sm">{g.submittedAt ? `Teslim ${formatDateTime(g.submittedAt)} · ${g.submittedBy?.name ?? "—"}` : "Henüz nihai teslim yapılmadı."} · {g.versions.length} sürüm · {g._count.screenshots} ekran görüntüsü{g.githubUrl ? <> · <a href={g.githubUrl} target="_blank" rel="noopener noreferrer" className="underline">GitHub</a></> : null}</p>
                  {final ? <p className="mt-1 text-sm"><a href={final.playUrl ?? final.externalUrl ?? undefined} target="_blank" rel="noopener noreferrer" className="underline">Nihai sürümü dene</a> · {final.externalUrl ? <span className="font-mono text-xs break-all">{final.externalUrl}</span> : <>{final.fileCount} dosya · {formatBytes(final.totalBytes)} · <span className="font-mono text-xs">{final.checksum?.slice(0, 16)}…</span></>}</p> : null}
                  {g.publishNote ? <p className="mt-1 text-sm text-muted-foreground">Yayın notu: {g.publishNote}{g.reviewedBy ? " (" + g.reviewedBy.name + ")" : ""}</p> : null}
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    {g.submittedAt || g.publishStatus !== "PENDING" ? <PublicationForm eventId={id} gameId={g.id} status={g.publishStatus} version={g.version} disabled={false} /> : null}
                    {g.versions.length > 1 || (g.versions.length && !g.finalVersionId) ? <OverrideFinalForm eventId={id} gameId={g.id} versions={g.versions.filter((v) => v.id !== g.finalVersionId)} disabled={window.juryStarted} /> : null}
                  </div>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!data.teams.length ? <p className="text-sm text-muted-foreground">{data.event.teamsPublishedAt ? "Takım yok." : "Takımlar henüz oluşturulmadı."}</p> : null}
    </>
  );
}
