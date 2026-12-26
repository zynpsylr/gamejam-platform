import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { EvaluationForm } from "@/components/forms/jury-forms";
import { ExternalGame } from "@/components/game/external-game";
import { GameFrame } from "@/components/game/game-frame";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getJuryEvaluation } from "@/modules/jury/queries";
import { hasSeparateGamesOrigin } from "@/modules/games/play-token";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Oyun değerlendirmesi" };

export default async function JuryEvaluationPage({ params }: PageProps<"/jury/[id]">) {
  const id = uuidParamOr404((await params).id);
  const data = await or404(getJuryEvaluation(await requireActor(), id));
  const { game, evaluation, criteria, window, canEdit } = data;
  const scores = Object.fromEntries((evaluation?.scores ?? []).map((s) => [s.criterionId, s.score]));
  return (
    <>
      <PageHeader title={game.title} description={`${game.team.name} · ${data.event.name}${data.versionNumber ? ` · ${data.versionNumber}. sürüm (nihai teslim)` : ""}`} actions={<Link href="/jury" className="text-sm underline">Atamalarım</Link>} />
      {data.playUrl ? <div className="mb-8"><GameFrame src={data.playUrl} sandbox={hasSeparateGamesOrigin() ? "allow-scripts allow-same-origin allow-pointer-lock" : "allow-scripts allow-pointer-lock"} title={game.title} /><a href={data.playUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm underline">Tam sayfada oyna</a></div> : data.externalUrl ? <div className="mb-8"><ExternalGame url={data.externalUrl} title={game.title} coverUrl={game.coverKey ? `/media/games/${game.id}/${game.coverKey}` : null} /></div> : null}
      <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="text-sm">
          {game.summary ? <p className="mb-3 text-base">{game.summary}</p> : null}
          {game.description ? <p className="mb-4 whitespace-pre-line">{game.description}</p> : null}
          {game.controls ? <><h2 className="font-semibold">Kontroller</h2><p className="mb-4 whitespace-pre-line">{game.controls}</p></> : null}
          {game.githubUrl ? <a href={game.githubUrl} target="_blank" rel="noopener noreferrer" className="underline">GitHub deposu</a> : null}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">Değerlendirme {evaluation?.status === "SUBMITTED" ? <Badge tone="success">Onaylandı {evaluation.submittedAt ? formatDateTime(evaluation.submittedAt) : ""}</Badge> : null}</h2>
          {!criteria.length ? <Alert tone="warning">Organizatör henüz ölçüt tanımlamadı.</Alert> : canEdit ? (
            <EvaluationForm assignmentId={data.id} criteria={criteria} scores={scores} comment={evaluation?.comment ?? null} version={evaluation?.version ?? 0} />
          ) : (
            <>
              {!window.open && evaluation?.status !== "SUBMITTED" ? <Alert tone="warning" className="mb-3">{window.notStarted ? "Değerlendirme henüz başlamadı." : "Değerlendirme süresi sona erdi."}</Alert> : null}
              <dl className="grid gap-2 border bg-card p-4 text-sm">
                {criteria.map((c) => <div key={c.id} className="flex justify-between gap-3"><dt>{c.name}</dt><dd className="tabular-nums">{scores[c.id] ?? "—"} / {c.maxScore}</dd></div>)}
                {evaluation?.comment ? <div className="mt-2 whitespace-pre-line text-muted-foreground">{evaluation.comment}</div> : null}
              </dl>
            </>
          )}
        </div>
      </div>
    </>
  );
}
