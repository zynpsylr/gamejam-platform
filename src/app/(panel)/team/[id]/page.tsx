import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { TeamProfileForm } from "@/components/forms/team-forms";
import { TeamOverview } from "@/components/team/team-overview";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getTeamDetail } from "@/modules/teams/queries";

export const metadata: Metadata = { title: "Takım çalışma alanı" };

export default async function TeamWorkspacePage({ params }: PageProps<"/team/[id]">) {
  const id = uuidParamOr404((await params).id);
  const { access, team, inputs } = await or404(getTeamDetail(await requireActor(), id));
  const canEdit = access.isMember || access.isOrganizer;
  return (
    <>
      <PageHeader
        title={team.name}
        description={team.event.name + (team.bio ? " · " + team.bio : "")}
        actions={<>{team.githubUrl ? <a href={team.githubUrl} target="_blank" rel="noopener noreferrer" className="text-sm underline">GitHub deposu</a> : null}{access.isOrganizer ? <Link href={"/admin/events/" + team.eventId + "/teams"} className="text-sm underline">Takım yönetimi</Link> : null}</>}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- kullanıcının girdiği harici https adresi */}
      {team.logoUrl ? <img src={team.logoUrl} alt={team.name + " logosu"} className="mb-6 size-24 border object-cover" /> : null}
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">Üyeler ve yaratıcı girdiler</h2>
        <TeamOverview members={team.members} inputs={inputs} />
      </section>
      {canEdit ? (
        <section className="mb-10">
          <h2 className="mb-3 text-lg font-semibold">Takım profili</h2>
          <TeamProfileForm team={team} />
        </section>
      ) : null}
    </>
  );
}
