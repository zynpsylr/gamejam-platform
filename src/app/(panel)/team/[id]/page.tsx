import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "@/components/home/countdown";
import { TeamProfileForm } from "@/components/forms/team-forms";
import { CloseSupportButton, DevlogForm, HideDevlogButton, SupportForm, SupportReplyForm, TaskForm } from "@/components/forms/workspace-forms";
import { TeamOverview } from "@/components/team/team-overview";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getTeamWorkspace } from "@/modules/workspace/queries";
import { TASK_STATUS_LABELS } from "@/modules/workspace/schemas";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Takım çalışma alanı" };

const SUPPORT_LABELS = { OPEN: "Açık", ANSWERED: "Yanıtlandı", CLOSED: "Kapalı" } as const;
const SUPPORT_TONES = { OPEN: "warning", ANSWERED: "success", CLOSED: "neutral" } as const;
const TASK_TONES = { TODO: "neutral", IN_PROGRESS: "primary", DONE: "success" } as const;

/** fill: yan yana duran kutular aynı yükseklikte olur. */
function Section({ id, title, fill = false, children }: { id: string; title: string; fill?: boolean; children: React.ReactNode }) {
  return <section aria-labelledby={id} className={fill ? "mb-10 grid grid-rows-[auto_1fr]" : "mb-10"}><h2 id={id} className="mb-3 scroll-mt-20 text-lg font-semibold">{title}</h2>{children}</section>;
}

export default async function TeamWorkspacePage({ params }: PageProps<"/team/[id]">) {
  const id = uuidParamOr404((await params).id);
  const actor = await requireActor();
  const now = new Date();
  const ws = await or404(getTeamWorkspace(actor, id, now));
  const { access, team, inputs, competition, event, canWrite } = ws;
  const members = team.members.filter((m) => !m.leftAt).map((m) => ({ id: m.user.id, name: m.user.name }));
  const running = event.competitionStartsAt && event.competitionEndsAt && event.competitionStartsAt <= now && now < event.competitionEndsAt;
  const hasResources = !!ws.resources.workspace || ws.resources.equipment.length > 0;
  return (
    <>
      <PageHeader
        title={team.name}
        description={team.event.name + (team.bio ? " · " + team.bio : "")}
        actions={<><Link href={"/team/" + team.id + "/game"} className="text-sm font-semibold underline">Oyun teslimi</Link>{team.githubUrl ? <a href={team.githubUrl} target="_blank" rel="noopener noreferrer" className="text-sm underline">GitHub deposu</a> : null}{canWrite ? <a href="#profil" className="text-sm underline">Takım adını ve logosunu düzenle</a> : null}{access.isOrganizer ? <Link href={"/admin/events/" + team.eventId + "/teams"} className="text-sm underline">Takım yönetimi</Link> : null}</>}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
      {team.logoUrl ? <img src={team.logoUrl} alt={team.name + " logosu"} className="mb-6 size-24 border object-cover" /> : null}

      <div className={hasResources ? "grid gap-x-3 lg:grid-cols-2" : undefined}>
        <Section id="yarisma" title="Yarışma" fill>
          <div className="grid content-start gap-4 border bg-card p-4 text-sm [&_.camp-countdown]:flex-col [&_.camp-countdown]:items-start">
            <div>
              {competition.theme ? (
                <><p className="text-muted-foreground">Tema{!competition.revealed ? " (henüz açıklanmadı; yalnızca organizatör görüyor)" : ""}</p><p className="font-display text-2xl">{competition.theme}</p>{competition.themeDescription ? <p className="mt-1 whitespace-pre-line">{competition.themeDescription}</p> : null}</>
              ) : <p>{competition.revealAt ? "Tema " + formatDateTime(competition.revealAt) + " tarihinde açıklanacak." : "Tema henüz planlanmadı."}</p>}
              {event.submissionDeadline ? <p className="mt-3">Oyun teslim son tarihi: <strong>{formatDateTime(event.submissionDeadline)}</strong></p> : null}
            </div>
            {running && event.competitionEndsAt ? <Countdown targetIso={event.competitionEndsAt.toISOString()} fromIso={event.competitionStartsAt!.toISOString()} periodLabel="Yarışma" label="Yarışmanın bitmesine" targetText={formatDateTime(event.competitionEndsAt)} /> : null}
            {competition.rules ? <details><summary className="cursor-pointer font-semibold">Yarışma kuralları</summary><p className="mt-2 whitespace-pre-line">{competition.rules}</p></details> : null}
          </div>
        </Section>

        {hasResources ? (
          <Section id="calisma-alani" title="Çalışma alanı ve ekipman" fill>
            <div className="grid content-start gap-2 border bg-card p-4 text-sm">
              {ws.resources.workspace ? <p>Çalışma alanı: <strong>{ws.resources.workspace.location}</strong>{ws.resources.workspace.notes ? " · " + ws.resources.workspace.notes : ""}</p> : null}
              {ws.resources.equipment.length ? <ul className="list-inside list-disc">{ws.resources.equipment.map((e) => <li key={e.id}>{e.equipment.name} × {e.quantity}{e.dueAt ? " · iade: " + formatDateTime(e.dueAt) : ""}</li>)}</ul> : null}
            </div>
          </Section>
        ) : null}
      </div>

      <Section id="uyeler" title="Üyeler ve yaratıcı girdiler"><TeamOverview members={team.members} inputs={inputs} /></Section>

      <Section id="gorevler" title={`Görevler (${ws.tasks.filter((t) => t.status === "DONE").length}/${ws.tasks.length} tamamlandı)`}>
        <ul className="mb-4 grid gap-3">
          {ws.tasks.map((t) => (
            <li key={t.id} className="border bg-card p-3 text-sm">
              <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{t.title}</span><Badge tone={TASK_TONES[t.status]}>{TASK_STATUS_LABELS[t.status]}</Badge><span className="text-muted-foreground">{t.assignee?.name ?? "Atanmadı"}{t.dueAt ? " · " + formatDateTime(t.dueAt) : ""}</span></p>
              {t.description ? <p className="mt-1 whitespace-pre-line text-muted-foreground">{t.description}</p> : null}
              {canWrite ? <details className="mt-2"><summary className="cursor-pointer text-xs underline">Düzenle</summary><div className="mt-2"><TaskForm teamId={id} members={members} task={{ id: t.id, title: t.title, description: t.description, status: t.status, dueAt: toLocalDateTimeInput(t.dueAt), version: t.version, assigneeId: t.assignee?.id ?? null }} /></div></details> : null}
            </li>
          ))}
          {!ws.tasks.length ? <li className="text-sm text-muted-foreground">Henüz görev yok.</li> : null}
        </ul>
        {canWrite ? <TaskForm teamId={id} members={members} /> : null}
      </Section>

      <Section id="devlog" title="Devlog">
        {canWrite ? <div className="mb-4"><DevlogForm teamId={id} /></div> : null}
        <ul className="grid gap-3">
          {ws.devlogs.map((d) => (
            <li key={d.id} className="border bg-card p-4 text-sm">
              <p className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{d.title}</span><span className="text-xs text-muted-foreground">{d.author?.name ?? "—"} · {formatDateTime(d.createdAt)}{d.isHidden ? " · gizlendi" : ""}</span></p>
              <p className="mt-2 whitespace-pre-line">{d.body}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- üyenin girdiği harici https görseli */}
              {d.imageUrl ? <img src={d.imageUrl} alt={d.title} className="mt-3 max-h-72 border object-contain" loading="lazy" /> : null}
              {access.isOrganizer && !d.isHidden ? <HideDevlogButton teamId={id} devlogId={d.id} /> : null}
            </li>
          ))}
          {!ws.devlogs.length ? <li className="text-sm text-muted-foreground">Henüz Devlog paylaşılmadı.</li> : null}
        </ul>
      </Section>

      <Section id="destek" title="Destek talepleri">
        {canWrite && access.isMember ? <div className="mb-4"><SupportForm teamId={id} instructors={ws.instructors} /></div> : null}
        <ul className="grid gap-3">
          {ws.support.map((r) => (
            <li key={r.id} className="border bg-card p-4 text-sm">
              <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{r.title}</span><Badge tone={SUPPORT_TONES[r.status]}>{SUPPORT_LABELS[r.status]}</Badge><span className="text-xs text-muted-foreground">{r.instructor?.name ?? "Tüm eğitmenler"} · {formatDateTime(r.createdAt)}</span></p>
              <p className="mt-1 whitespace-pre-line">{r.description}</p>
              {r.replies.map((rep) => <div key={rep.id} className="mt-2 border-l-4 border-primary pl-3"><p className="whitespace-pre-line">{rep.body}</p><p className="text-xs text-muted-foreground">{rep.author?.name ?? "—"} · {formatDateTime(rep.createdAt)}</p></div>)}
              {r.status !== "CLOSED" ? <div className="mt-3 grid gap-2"><SupportReplyForm teamId={id} requestId={r.id} />{access.isMember || access.isOrganizer ? <CloseSupportButton teamId={id} requestId={r.id} /> : null}</div> : null}
            </li>
          ))}
          {!ws.support.length ? <li className="text-sm text-muted-foreground">Destek talebi yok.</li> : null}
        </ul>
      </Section>

      {canWrite ? <Section id="profil" title="Takım profili"><TeamProfileForm team={team} /></Section> : null}
    </>
  );
}
