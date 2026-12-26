import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { CreativeInputsForm } from "@/components/forms/team-forms";
import { TeamOverview } from "@/components/team/team-overview";
import { requireActor } from "@/lib/authorization";
import { getMyCreativeForms, getMyTeams } from "@/modules/teams/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Takımım ve Game Jam" };

export default async function MyTeamPage() {
  const actor = await requireActor();
  const [teams, allForms] = await Promise.all([getMyTeams(actor), getMyCreativeForms(actor)]);
  // Takımlar açıklandıktan sonra girdiler takım kartlarında görünür; kilitli form ayrıca gösterilmez.
  const forms = allForms.filter((f) => !f.event.teamsPublishedAt);
  return (
    <>
      <PageHeader title="Takımım ve Game Jam" description="Yaratıcı girdilerin ve takım çalışma alanın." />
      {teams.map(({ team, inputs }) => (
        <section key={team.id} className="mb-10">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold">{team.name} <span className="text-sm font-normal text-muted-foreground">· {team.event.name}</span></h2>
            <p className="flex flex-wrap gap-4 text-sm">
              {team.event.publishStatus !== "ARCHIVED" ? <Link href={"/team/" + team.id + "#profil"} className="underline">Takım adını ve logosunu düzenle</Link> : null}
              <Link href={"/team/" + team.id} className="underline">Takım çalışma alanı</Link>
            </p>
          </div>
          <TeamOverview members={team.members} inputs={inputs} />
        </section>
      ))}
      {forms.map((f) => (
        <section key={f.event.id} className="mb-10">
          <h2 className="mb-1 text-lg font-semibold">Yaratıcı girdilerim · {f.event.name}</h2>
          {f.open ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                {f.event.creativeInputDeadline ? "Son tarih: " + formatDateTime(f.event.creativeInputDeadline) + ". O zamana kadar değiştirebilirsin." : "Takımlar açıklanana kadar değiştirebilirsin."}{" "}Takımlar açıklanana kadar diğer katılımcılar girdilerini göremez.
              </p>
              {f.fields.length ? <CreativeInputsForm eventId={f.event.id} fields={f.fields} /> : <p className="text-sm text-muted-foreground">Organizasyon ekibi henüz yaratıcı girdi alanı tanımlamadı.</p>}
            </>
          ) : <p className="text-sm text-muted-foreground">Girdi süresi sona erdi. Takımlar açıklanınca takımın ve girdilerin burada görünecek.</p>}
        </section>
      ))}
      {!teams.length && !forms.length ? <EmptyState title="Henüz takım veya Game Jam yok" description="Bir etkinliğin katılımcısı olduğunda yaratıcı girdilerin ve takımın burada görünür." /> : null}
    </>
  );
}
