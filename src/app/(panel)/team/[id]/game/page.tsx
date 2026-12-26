import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { CoverForm, GameInfoForm, GameRolesForm, LinkVersionForm, RemoveScreenshotButton, ScreenshotForm, SubmitFinalButton, VersionUploadForm } from "@/components/forms/game-forms";
import { ExternalGame } from "@/components/game/external-game";
import { GameFrame } from "@/components/game/game-frame";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getTeamGame } from "@/modules/games/queries";
import { PUBLISH_LABELS, PUBLISH_TONES } from "@/modules/games/schemas";
import { formatBytes, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Oyun teslimi" };

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section aria-labelledby={id} className="mb-10"><h2 id={id} className="mb-3 text-lg font-semibold">{title}</h2>{children}</section>;
}

export default async function TeamGamePage({ params }: PageProps<"/team/[id]/game">) {
  const id = uuidParamOr404((await params).id);
  const actor = await requireActor();
  const { team, event, game, window, canWrite, access, sandbox } = await or404(getTeamGame(actor, id));
  const final = game?.versions.find((v) => v.id === game.finalVersionId) ?? null;
  return (
    <>
      <PageHeader title={"Oyun teslimi · " + team.name} description={event.name} actions={<Link href={"/team/" + team.id} className="text-sm underline">Çalışma alanına dön</Link>} />

      <div className="mb-8 grid gap-3 border bg-card p-4 text-sm md:grid-cols-3">
        <p>Teslim durumu<br />{game?.submittedAt ? <Badge tone="success">Teslim edildi · {final?.number}. sürüm</Badge> : <Badge tone="warning">Teslim edilmedi</Badge>}</p>
        <p>Son teslim<br /><strong>{window.deadline ? formatDateTime(window.deadline) : "Takvim girilmedi"}</strong></p>
        <p>Yayın<br />{game ? <Badge tone={PUBLISH_TONES[game.publishStatus]}>{PUBLISH_LABELS[game.publishStatus]}</Badge> : "—"}{game?.publishStatus === "REJECTED" && game.publishNote ? <span className="mt-1 block text-xs">Gerekçe: {game.publishNote}</span> : null}</p>
      </div>
      {!window.open ? <Alert tone="warning" className="mb-8">{window.closed ? "Teslim süresi doldu. Takım artık oyun bilgilerini, görselleri veya sürümleri değiştiremez." : window.opensAt ? `Oyun teslimi ${formatDateTime(window.opensAt)} tarihinde açılacak.` : "Organizatör yarışma takvimini henüz girmedi."}</Alert> : null}
      {window.open && !access.isMember ? <Alert tone="info" className="mb-8">Bu sayfayı yalnızca görüntülüyorsunuz; teslimi takım üyeleri yapar.</Alert> : null}

      <Section id="bilgiler" title="Oyun bilgileri">
        {canWrite ? <GameInfoForm teamId={team.id} game={game} disabled={false} /> : game ? (
          <div className="border bg-card p-4 text-sm"><p className="font-display text-2xl">{game.title}</p>{game.genre ? <p className="text-muted-foreground">{game.genre}</p> : null}{game.summary ? <p>{game.summary}</p> : null}{game.description ? <p className="mt-2 whitespace-pre-line">{game.description}</p> : null}</div>
        ) : <p className="text-sm text-muted-foreground">Henüz oyun kaydı yok.</p>}
      </Section>

      <Section id="gorevler" title="Ekip ve görevler">
        <p className="mb-3 text-sm text-muted-foreground">Kimin ne yaptığı oyun sayfasındaki künyede görünür.</p>
        {canWrite ? <GameRolesForm teamId={team.id} members={team.members} /> : <ul className="grid gap-1 border bg-card p-4 text-sm">{team.members.map((m) => <li key={m.user.id}>{m.user.name}{m.gameRole ? " · " + m.gameRole : ""}</li>)}</ul>}
      </Section>

      {game ? (
        <>
          <Section id="surumler" title={`Sürümler (${game.versions.length})`}>
            {canWrite ? <div className="mb-4 grid items-start gap-4 lg:grid-cols-2"><LinkVersionForm teamId={team.id} disabled={false} /><VersionUploadForm teamId={team.id} disabled={false} /></div> : null}
            {game.versions.length ? (
              <ol className="grid gap-3">
                {game.versions.map((v) => (
                  <li key={v.id} className="border bg-card p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p><strong>{v.number}. sürüm</strong> {v.id === game.finalVersionId ? <Badge tone="success">Nihai teslim</Badge> : null}</p>
                      <div className="flex flex-wrap items-center gap-3">
                        <a href={v.playUrl ?? v.externalUrl ?? undefined} target="_blank" rel="noopener noreferrer" className="underline">{v.playUrl ? "Yeni sekmede dene" : "Oyun sayfasını aç"}</a>
                        {canWrite && v.id !== game.finalVersionId ? <SubmitFinalButton teamId={team.id} versionId={v.id} label={game.finalVersionId ? "Bu sürümü nihai yap" : "Nihai teslim olarak gönder"} /> : null}
                      </div>
                    </div>
                    <p className="mt-1 text-muted-foreground">{formatDateTime(v.createdAt)} · {v.createdBy?.name ?? "—"} · {v.externalUrl ? "harici bağlantı" : `${v.fileCount} dosya · ${formatBytes(v.totalBytes)}`}</p>
                    {v.notes ? <p className="mt-1">{v.notes}</p> : null}
                    <p className="mt-1 font-mono text-xs break-all text-muted-foreground">{v.externalUrl ?? "SHA-256 " + v.checksum}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted-foreground">Henüz sürüm eklenmedi.</p>}
          </Section>

          {final ? (
            <Section id="onizleme" title={`Önizleme · ${final.number}. sürüm`}>
              {final.playUrl ? <GameFrame src={final.playUrl} sandbox={sandbox} title={game.title} /> : final.externalUrl ? <ExternalGame url={final.externalUrl} title={game.title} coverUrl={game.coverKey ? `/media/games/${game.id}/${game.coverKey}` : null} /> : null}
            </Section>
          ) : null}

          <Section id="gorseller" title="Kapak ve ekran görüntüleri">
            <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
                {game.coverKey ? <img src={`/media/games/${game.id}/${game.coverKey}`} alt="Kapak görseli" className="mb-3 aspect-video w-full border object-cover" /> : <p className="mb-3 text-sm text-muted-foreground">Kapak yok.</p>}
                {canWrite ? <CoverForm teamId={team.id} disabled={false} /> : null}
              </div>
              <div>
                <ul className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3">
                  {game.screenshots.map((s) => (
                    <li key={s.id} className="border bg-card p-2 text-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
                      <img src={`/media/games/${game.id}/${s.storageKey}`} alt={s.caption ?? "Ekran görüntüsü"} className="aspect-video w-full object-cover" />
                      <div className="mt-1 flex items-center justify-between gap-2"><span>{s.caption}</span>{canWrite ? <RemoveScreenshotButton teamId={team.id} screenshotId={s.id} /> : null}</div>
                    </li>
                  ))}
                </ul>
                {canWrite ? <ScreenshotForm teamId={team.id} disabled={false} /> : null}
              </div>
            </div>
          </Section>
        </>
      ) : null}
    </>
  );
}
