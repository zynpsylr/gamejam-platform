import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { AssignAllButton, AssignmentToggle, AwardForm, CriterionForm, DefaultCriteriaButton, PublishResultsButton, ReopenEvaluationForm, ScheduleResultsButton, UnpublishResultsForm } from "@/components/forms/jury-forms";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getJuryAdmin } from "@/modules/jury/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Jüri ve sonuçlar" };

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section aria-labelledby={id} className="mb-12"><h2 id={id} className="mb-3 text-lg font-semibold">{title}</h2>{children}</section>;
}
const fmt = (n: number | null) => (n === null ? "—" : new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n));

export default async function JuryAdminPage({ params }: PageProps<"/admin/events/[id]/jury">) {
  const id = uuidParamOr404((await params).id);
  const data = await or404(getJuryAdmin(await requireActor(), id));
  const { event, criteria, jury, games, assignments, awards, results, progress, window, vote, criteriaLocked } = data;
  const archived = event.publishStatus === "ARCHIVED";
  const published = !!event.resultsPublishedAt;
  const ready = progress.active > 0 && progress.submitted >= progress.active;
  const assignment = (juryId: string, gameId: string) => assignments.find((a) => a.juryId === juryId && a.gameId === gameId);
  const evaluated = assignments.filter((a) => a.evaluation);
  return (
    <>
      <PageHeader title="Jüri ve sonuçlar" description={event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />
      <dl className="mb-6 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        {[["Teslim edilen oyun", games.length], ["Jüri üyesi", jury.length], ["Onaylanan değerlendirme", `${progress.submitted}/${progress.active}`], ["Taslak", progress.drafts]].map(([label, value]) => (
          <div key={String(label)} className="border bg-card p-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-display text-2xl tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <p className="mb-8 text-sm text-muted-foreground">
        Jüri: {event.juryStartsAt ? formatDateTime(event.juryStartsAt) : "—"} – {event.juryEndsAt ? formatDateTime(event.juryEndsAt) : "—"} ({window.open ? "açık" : window.ended ? "bitti" : "başlamadı"}) ·
        Halk oylaması: {vote.startsAt ? formatDateTime(vote.startsAt) : "—"} – {vote.endsAt ? formatDateTime(vote.endsAt) : "—"} ({vote.open ? "açık" : vote.ended ? "bitti" : "kapalı"}). Tarihler “Kamp takvimi” sekmesinden girilir.
      </p>
      {published ? <Alert tone="success" className="mb-8">Sonuçlar {formatDateTime(event.resultsPublishedAt)} tarihinde yayınlandı. Ölçüt, atama ve ödül değişiklikleri için önce yayını geri alın.</Alert> : null}

      <Section id="olcutler" title="Değerlendirme ölçütleri">
        {criteriaLocked ? <p className="mb-3 text-sm text-muted-foreground">Onaylanmış değerlendirme olduğu için puan ölçeği ve ağırlıklar kilitli.</p> : null}
        {!criteria.length && !archived ? <div className="mb-4"><DefaultCriteriaButton eventId={id} /></div> : null}
        <div className="grid gap-3">
          {criteria.map((c) => <CriterionForm key={c.id} eventId={id} criterion={c} locked={criteriaLocked} disabled={archived || published} />)}
          {!criteriaLocked ? <CriterionForm eventId={id} locked={false} disabled={archived || published} /> : null}
        </div>
      </Section>

      <Section id="atamalar" title="Jüri atamaları">
        {!jury.length ? <p className="text-sm text-muted-foreground">Bu etkinlikte jüri rolüne sahip kullanıcı yok. Etkinlik ekibinden jüri rolü verin.</p> : !games.length ? <p className="text-sm text-muted-foreground">Henüz teslim edilmiş oyun yok.</p> : (
          <>
            <div className="mb-3"><AssignAllButton eventId={id} disabled={archived || published} /></div>
            <div className="overflow-x-auto border">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted"><tr><th className="p-3">Oyun</th>{jury.map((j) => <th key={j.id} className="p-3">{j.name}</th>)}</tr></thead>
                <tbody>
                  {games.map((g) => (
                    <tr key={g.id} className="border-b">
                      <td className="p-3"><span className="font-semibold">{g.title}</span><br /><span className="text-xs text-muted-foreground">{g.team.name}</span></td>
                      {jury.map((j) => {
                        const a = assignment(j.id, g.id);
                        const conflict = g.team.members.some((m) => m.userId === j.id);
                        const status = a?.isActive ? (a.evaluation?.status === "SUBMITTED" ? "Onaylandı" : a.evaluation ? "Taslak" : "Atandı") : null;
                        return (
                          <td key={j.id} className="p-3">
                            {conflict ? <Badge tone="danger">Çıkar çatışması</Badge> : (
                              <div className="flex flex-col items-start gap-1">
                                {status ? <Badge tone={status === "Onaylandı" ? "success" : status === "Taslak" ? "warning" : "neutral"}>{status}</Badge> : null}
                                {a?.evaluation?.status !== "SUBMITTED" ? <AssignmentToggle eventId={id} juryId={j.id} gameId={g.id} active={!!a?.isActive} label={a?.isActive ? "Kaldır" : "Ata"} disabled={archived || published} /> : null}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>

      <Section id="siralama" title="Hesaplanan sıralama (yalnızca organizatör)">
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Sıra", "Oyun", "Puan (0–100)", "Değerlendirme", ...criteria.filter((c) => c.isActive).map((c) => c.name), "Halk oyu"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.game.id} className="border-b">
                  <td className="p-3 tabular-nums">{r.rank ?? "—"}{r.tieBroken ? <span title="Eşit puan; ölçüt ortalamalarıyla sıralandı"> *</span> : null}</td>
                  <td className="p-3">{r.game.title}</td>
                  <td className="p-3 font-semibold tabular-nums">{fmt(r.score)}</td>
                  <td className="p-3 tabular-nums">{r.evaluations}</td>
                  {r.perCriterion.map((p) => <td key={p.criterionId} className="p-3 tabular-nums">{fmt(p.average)}</td>)}
                  <td className="p-3 tabular-nums">{r.votes}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!results.length ? <p className="p-4 text-sm text-muted-foreground">Sonuç yok.</p> : null}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Puan: her onaylı değerlendirmede Σ(puan ÷ en yüksek × ağırlık) ÷ Σ ağırlık × 100; oyun puanı bunların ortalaması. Yalnızca onaylanmış değerlendirmeler sayılır. Eşitlikte ağırlığı en yüksek ölçütün ortalaması, sonra sıradaki ölçütler karşılaştırılır (* ile gösterilir); hepsi eşitse sıra paylaşılır.</p>
      </Section>

      {evaluated.length ? (
        <Section id="degerlendirmeler" title="Değerlendirmeler ve yorumlar">
          <ul className="grid gap-3">
            {evaluated.map((a) => (
              <li key={a.id} className="border bg-card p-4 text-sm">
                <p><strong>{games.find((g) => g.id === a.gameId)?.title}</strong> · {jury.find((j) => j.id === a.juryId)?.name ?? "—"} · <Badge tone={a.evaluation!.status === "SUBMITTED" ? "success" : "warning"}>{a.evaluation!.status === "SUBMITTED" ? "Onaylandı" : "Taslak"}</Badge></p>
                {a.evaluation!.comment ? <p className="mt-1 whitespace-pre-line">{a.evaluation!.comment}</p> : null}
                {a.evaluation!.status === "SUBMITTED" && !published && !archived ? <div className="mt-3 max-w-xl"><ReopenEvaluationForm eventId={id} evaluationId={a.evaluation!.id} /></div> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section id="oduller" title="Ödüller">
        <div className="grid gap-3">
          {awards.map((a) => <AwardForm key={a.id} eventId={id} award={a} games={games} disabled={archived || published} />)}
          <AwardForm eventId={id} games={games} disabled={archived || published} />
        </div>
      </Section>

      <Section id="yayin" title="Sonuç yayını">
        {published ? <div className="max-w-xl"><UnpublishResultsForm eventId={id} /></div> : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">Yayınlandığında ödüller ve halkın favorisi etkinlik sayfasında ve oyun sayfalarında görünür; takımlara e-posta gider. Tüm etkin atamaların değerlendirmesi onaylanmış olmalı.</p>
            {event.resultsScheduled ? <Alert tone="info" className="mb-3">Sonuçlar {formatDateTime(event.resultsAt)} tarihinde kendiliğinden yayınlanacak. O sırada tamamlanmamış değerlendirme varsa yayın, değerlendirme tamamlanana kadar bekler.</Alert> : <p className="mb-3 text-sm text-muted-foreground">Takvimdeki açıklama tarihi: {event.resultsAt ? formatDateTime(event.resultsAt) : "girilmedi (“Kamp takvimi” sekmesi)"}.</p>}
            <div className="flex flex-wrap gap-3">
              <PublishResultsButton eventId={id} disabled={archived || !ready} />
              <ScheduleResultsButton eventId={id} scheduled={event.resultsScheduled} disabled={archived || (!event.resultsScheduled && (!ready || !event.resultsAt))} />
            </div>
          </>
        )}
      </Section>
    </>
  );
}
