import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import {
  CreativeFieldForm, DefaultCreativeFieldsButton, FinalizeTeamsButton, MemberChangeForm, PreviewTeamsButton, PublishTeamsButton, TeamRulesForm,
} from "@/components/forms/team-forms";
import { CATEGORY_LABELS } from "@/config/application-fields";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getTeamAdminPage } from "@/modules/teams/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Takımlar ve yaratıcı girdiler" };

const GENERATION_LABELS = { PREVIEW: "Ön izleme", FINALIZED: "Kesinleşti", DISCARDED: "Geçersiz" } as const;

export default async function TeamsAdminPage({ params }: PageProps<"/admin/events/[id]/teams">) {
  const id = uuidParamOr404((await params).id);
  const data = await or404(getTeamAdminPage(await requireActor(), id));
  const archived = data.event.publishStatus === "ARCHIVED";
  const finalized = data.teams.length > 0;
  const eligible = data.participants.filter((p) => p.category && p.isActive);
  const count = (c: "PROGRAMMER" | "DESIGNER") => eligible.filter((p) => p.category === c).length;
  const teamOf = new Map(data.teams.flatMap((t) => t.current.map((m) => [m.user.id, t.name] as const)));
  return (
    <>
      <PageHeader title="Takımlar ve yaratıcı girdiler" description={data.event.name} actions={<Link href={"/admin/events/" + id} className="text-sm underline">Etkinliğe dön</Link>} />

      <section className="mb-10">
        <h2 className="mb-2 text-lg font-semibold">Yaratıcı girdiler</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Son tarih: {data.event.creativeInputDeadline ? formatDateTime(data.event.creativeInputDeadline) : "belirlenmedi (takımlar yayınlanınca kapanır)"} · etkinlik takviminden değiştirilir. Takımlar yayınlanana kadar katılımcılar birbirinin girdisini göremez; sonra yalnızca kendi takımlarındakileri görür.
        </p>
        {!data.fields.length ? <div className="mb-4"><DefaultCreativeFieldsButton eventId={id} /></div> : null}
        <div className="mb-4 grid gap-3">
          {data.fields.map((f) => <div key={f.id}><p className="mb-1 text-xs text-muted-foreground">{f._count.inputs} girdi</p><CreativeFieldForm eventId={id} field={f} disabled={archived} /></div>)}
          <CreativeFieldForm eventId={id} disabled={archived} />
        </div>
        <h3 className="mb-2 font-semibold">Eksik girdi takibi</h3>
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Katılımcı", "Kategori", "Zorunlu girdiler", "Takım"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {data.participants.map((p) => (
                <tr key={p.id} className="border-b">
                  <td className="p-3">{p.name}<p className="text-xs text-muted-foreground">{p.email}</p></td>
                  <td className="p-3">{p.category ? CATEGORY_LABELS[p.category] : <Badge tone="warning">Belirsiz</Badge>}</td>
                  <td className="p-3">{p.creativeFilled >= data.requiredCreativeCount ? <Badge tone="success">Tamam</Badge> : <Badge tone="danger">{p.creativeFilled}/{data.requiredCreativeCount}</Badge>}</td>
                  <td className="p-3">{teamOf.get(p.id) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.participants.length ? <p className="p-4 text-sm text-muted-foreground">Henüz katılımcı yok.</p> : null}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-2 text-lg font-semibold">Takım kuralları</h2>
        <p className="mb-3 text-sm text-muted-foreground">Uygun aday: {count("PROGRAMMER")} programcı, {count("DESIGNER")} tasarımcı (katılımı onaylanmış, hesabı aktif, kategorisi belli).</p>
        <TeamRulesForm eventId={id} rules={data.rules} disabled={archived || finalized} />
      </section>

      {!finalized ? (
        <section className="mb-10">
          <h2 className="mb-3 text-lg font-semibold">Oluşturma ve ön izleme</h2>
          <PreviewTeamsButton eventId={id} again={!!data.preview} disabled={archived} />
          {data.preview ? (
            <div className="mt-4 grid gap-4">
              <p className="text-sm text-muted-foreground">Ön izleme {formatDateTime(data.preview.createdAt)} · tohum {data.preview.seed}. Kesinleştirmeden takımlar oluşmaz.</p>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {data.preview.teams.map((t) => (
                  <div key={t.number} className="border bg-card p-3 text-sm">
                    <p className="mb-1 font-semibold">Takım {t.number}</p>
                    <ul>{t.members.map((m) => <li key={m.userId}>{m.name} <span className="text-xs text-muted-foreground">· {CATEGORY_LABELS[m.category]}</span></li>)}</ul>
                  </div>
                ))}
              </div>
              {data.preview.unassigned.length ? <Alert tone="warning">Kurala sığmayan {data.preview.unassigned.length} katılımcı atanmadı: {data.preview.unassigned.map((u) => u.name).join(", ")}. Kesinleştirdikten sonra elle ekleyebilirsiniz.</Alert> : null}
              {!archived ? <FinalizeTeamsButton eventId={id} generationId={data.preview.id} /> : null}
            </div>
          ) : null}
        </section>
      ) : (
        <section className="mb-10">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Takımlar ({data.teams.length})</h2>
            {data.event.teamsPublishedAt ? <Badge tone="success">Yayınlandı · {formatDateTime(data.event.teamsPublishedAt)}</Badge> : <PublishTeamsButton eventId={id} disabled={archived} />}
          </div>
          <div className="mb-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.teams.map((t) => (
              <div key={t.id} className="border bg-card p-4 text-sm">
                <p className="mb-2 flex items-center justify-between gap-2 font-semibold"><Link href={"/team/" + t.id} className="underline">{t.name}</Link>{t.issues.length ? <Badge tone="warning">{t.issues.join(", ")}</Badge> : <Badge tone="success">Kurala uygun</Badge>}</p>
                <ul className="grid gap-1">{t.current.map((m) => <li key={m.id}>{m.user.name} <span className="text-xs text-muted-foreground">· {CATEGORY_LABELS[m.category]}</span></li>)}</ul>
                {t.past.length ? <p className="mt-2 text-xs text-muted-foreground">Ayrılanlar: {t.past.map((m) => m.user.name + " (" + m.leftReason + ")").join(", ")}</p> : null}
              </div>
            ))}
          </div>
          {!archived ? <MemberChangeForm eventId={id} people={eligible.map((p) => ({ id: p.id, name: p.name, team: teamOf.get(p.id) ?? null }))} teams={data.teams.map((t) => ({ id: t.id, name: t.name }))} /> : null}
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Oluşturma geçmişi</h2>
        <ul className="grid gap-1 text-sm">
          {data.history.map((g) => <li key={g.id}>{formatDateTime(g.createdAt)} · {g.createdBy?.name ?? "—"} · tohum {g.seed} · {GENERATION_LABELS[g.status]}</li>)}
          {!data.history.length ? <li className="text-muted-foreground">Henüz oluşturma yapılmadı.</li> : null}
        </ul>
      </section>
    </>
  );
}
