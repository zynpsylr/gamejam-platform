import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { listMyTrainings } from "@/modules/trainings/queries";
import { getMyAttendance } from "@/modules/attendance/queries";
import { getMyCreativeForms, getMyTeams } from "@/modules/teams/queries";
import { getPublicCompetition } from "@/modules/competition/queries";
import { getMySupportQueue } from "@/modules/workspace/queries";
import { getMyPayments } from "@/modules/payments/queries";
import { formatCurrency } from "@/utils/format";
import { formatDateTime } from "@/utils/format";
import { PageHeader } from "@/components/shared/page-header";
import { PhaseBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/config/roles";
import { requireActor } from "@/lib/authorization";
import { listMyMemberships } from "@/modules/events/queries";
import { formatDate } from "@/utils/format";

export const metadata: Metadata = { title: "Panelim" };

export default async function DashboardPage() {
  const actor = await requireActor();
  const [memberships, trainings, attendance, teams, creativeForms] = await Promise.all([listMyMemberships(actor), listMyTrainings(actor), getMyAttendance(actor), getMyTeams(actor), getMyCreativeForms(actor)]);
  const now = new Date();
  const instructor = memberships.some((m) => m.role === "INSTRUCTOR" || m.role === "ASSISTANT_INSTRUCTOR");
  const [competitions, support, payments] = await Promise.all([
    Promise.all(teams.map(async ({ team }) => ({ team, competition: await getPublicCompetition(team.eventId, now) }))),
    instructor ? getMySupportQueue(actor) : Promise.resolve([]),
    instructor ? getMyPayments(actor) : Promise.resolve(null),
  ]);
  const openCreativeForms = creativeForms.filter((f) => f.open && f.fields.length).map((f) => ({ event: f.event, missing: f.fields.filter((x) => x.required && !x.value).length }));
  const upcoming = trainings.filter((t) => t.status === "SCHEDULED" && t.endsAt >= now).slice(0, 3);

  // Aynı etkinlikteki rolleri tek satırda topla.
  const byEvent = new Map<string, { event: (typeof memberships)[number]["event"]; roles: string[] }>();
  for (const m of memberships) {
    const entry = byEvent.get(m.event.id) ?? { event: m.event, roles: [] };
    entry.roles.push(ROLE_LABELS[m.role]);
    byEvent.set(m.event.id, entry);
  }

  return (
    <>
      <PageHeader title={`Merhaba, ${actor.name.split(" ")[0]}`} description="Yer aldığın etkinlikler ve bu etkinliklerdeki rollerin." />
      {attendance.filter((a) => a.warning).map((a) => (
        <Alert key={a.eventId} tone="warning" className="mb-4">
          {a.eventName}: devam oranın %{a.summary.rate}, zorunlu oran %{a.minRate}. {a.summary.absent} oturuma katılmadın.
        </Alert>
      ))}
      {openCreativeForms.length ? (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Yaratıcı girdilerim</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {openCreativeForms.map(({ event, missing }) => (
              <li key={event.id} className="border bg-card p-3 text-sm">
                <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{event.name}</span>{missing ? <Badge tone="warning">{missing} zorunlu girdi eksik</Badge> : <Badge tone="success">Tamam</Badge>}</p>
                <p className="mt-1 text-muted-foreground">{event.creativeInputDeadline ? "Son tarih: " + formatDateTime(event.creativeInputDeadline) : "Takımlar açıklanana kadar değiştirebilirsin."}</p>
                <Link href="/team" className="mt-1 inline-block text-link underline">{missing ? "Girdilerimi gir" : "Girdilerimi düzenle"}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {competitions.length ? (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Takımım ve Game Jam</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {competitions.map(({ team, competition }) => (
              <li key={team.id} className="border bg-card p-3 text-sm">
                <Link href={"/team/" + team.id} className="font-semibold text-link underline">{team.name}</Link> · {team.event.name} · {team.members.length} üye
                {competition?.theme ? <p className="mt-1">Tema: <strong>{competition.theme}</strong></p> : competition?.revealAt ? <p className="mt-1 text-muted-foreground">Tema {formatDateTime(competition.revealAt)} tarihinde açıklanacak.</p> : null}
                {competition?.submissionDeadline ? <p className="text-muted-foreground">Oyun teslimi: {formatDateTime(competition.submissionDeadline)}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {instructor ? (
        <section className="mb-8 grid gap-3 sm:grid-cols-3">
          <Link href="/support" className="border bg-card p-4 text-sm hover:border-primary"><p className="text-muted-foreground">Açık destek talepleri</p><p className="text-2xl font-semibold tabular-nums">{support.filter((r) => r.status === "OPEN").length}</p></Link>
          <Link href="/payments" className="border bg-card p-4 text-sm hover:border-primary"><p className="text-muted-foreground">Onaylı eğitim süresi</p><p className="text-2xl font-semibold tabular-nums">{Math.round((payments?.payments.filter((p) => p.status !== "CANCELLED").reduce((sum, p) => sum + p.minutes, 0) ?? 0) / 6) / 10} saat</p></Link>
          <Link href="/payments" className="border bg-card p-4 text-sm hover:border-primary"><p className="text-muted-foreground">Ödeme bekleyen hakediş</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(payments?.totals.unpaid ?? 0)}</p></Link>
        </section>
      ) : null}
      {upcoming.length ? (
        <section className="mb-8">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg font-semibold">Yaklaşan eğitimler</h2><Link href="/trainings" className="text-sm underline">Tümü</Link></div>
          <ul className="grid gap-2">
            {upcoming.map((t) => (
              <li key={t.id} className="border bg-card p-3 text-sm"><Link href={"/trainings/" + t.id} className="font-semibold text-link underline">{t.title}</Link> · {formatDateTime(t.startsAt)}{t.location ? " · " + t.location : ""}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {attendance.some((a) => a.summary.rate !== null) ? (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Devam durumum</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {attendance.filter((a) => a.summary.rate !== null).map((a) => (
              <li key={a.eventId} className="border bg-card p-3 text-sm"><p className="font-semibold">{a.eventName}</p><p className="text-muted-foreground">%{a.summary.rate} devam · {a.summary.present + a.summary.late} katıldı · {a.summary.excused} mazeretli · {a.summary.absent} katılmadı</p></li>
            ))}
          </ul>
        </section>
      ) : null}
      <h2 className="mb-3 text-lg font-semibold">Etkinliklerim</h2>
      {byEvent.size === 0 ? (
        <EmptyState title="Henüz bir etkinliğe atanmadın" description="Bir etkinliğe eklendiğinde rolün ve etkinliğin aşaması burada görünecek." />
      ) : (
        <ul className="grid gap-3">
          {[...byEvent.values()].map(({ event, roles }) => (
            <li key={event.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {event.name} <span className="text-muted-foreground">({event.year})</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(event.startsAt)} – {formatDate(event.endsAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {roles.map((role) => (
                  <Badge key={role}>{role}</Badge>
                ))}
                <PhaseBadge phase={event.phase} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
