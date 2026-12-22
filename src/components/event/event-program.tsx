import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { formatDateTime } from "@/utils/format";

type Program = {
  trainings: { id: string; title: string; startsAt: Date; endsAt: Date; location: string | null; instructors: { user: { name: string } }[] }[];
  teams: { id: string; name: string; _count: { members: number } }[];
};
type Competition = { theme: string | null; themeDescription: string | null; revealAt: Date | null; competitionStartsAt: Date | null; competitionEndsAt: Date | null; submissionDeadline: Date | null; rules: string | null } | null;

/** Etkinlik detayı: eğitim programı, yarışma (tema yalnızca açıklandıysa) ve yayınlanmış takımlar. Veri yoksa bölüm çizilmez. */
export function EventProgram({ program, competition }: { program: Program; competition: Competition }) {
  const hasCompetition = !!competition && (competition.theme || competition.competitionStartsAt || competition.rules);
  if (!program.trainings.length && !program.teams.length && !hasCompetition) return null;
  return (
    <section aria-labelledby="program" className="py-12">
    <Container>
      <SectionHeader pixel id="program" title="Program" />
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {program.trainings.length ? (
          <div>
            <h3 className="mb-3 font-semibold">Eğitimler</h3>
            <ul className="grid gap-2">
              {program.trainings.map((t) => (
                <li key={t.id} className="border bg-card p-3 text-sm">
                  <p className="font-semibold">{t.title}</p>
                  <p className="text-muted-foreground">{formatDateTime(t.startsAt)} – {formatDateTime(t.endsAt)}{t.location ? " · " + t.location : ""}{t.instructors.length ? " · " + t.instructors.map((i) => i.user.name).join(", ") : ""}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="grid gap-6">
          {hasCompetition && competition ? (
            <div>
              <h3 className="mb-3 font-semibold">Game Jam</h3>
              <div className="border bg-card p-4 text-sm">
                {competition.theme ? (
                  <>
                    <p className="text-muted-foreground">Yarışma teması</p>
                    <p className="font-display text-2xl">{competition.theme}</p>
                    {competition.themeDescription ? <p className="mt-2 whitespace-pre-line">{competition.themeDescription}</p> : null}
                  </>
                ) : competition.revealAt ? <p>Tema {formatDateTime(competition.revealAt)} tarihinde açıklanacak.</p> : null}
                <dl className="mt-3 grid gap-1">
                  {competition.competitionStartsAt ? <div><dt className="inline text-muted-foreground">Başlangıç: </dt><dd className="inline">{formatDateTime(competition.competitionStartsAt)}</dd></div> : null}
                  {competition.competitionEndsAt ? <div><dt className="inline text-muted-foreground">Bitiş: </dt><dd className="inline">{formatDateTime(competition.competitionEndsAt)}</dd></div> : null}
                  {competition.submissionDeadline ? <div><dt className="inline text-muted-foreground">Oyun teslimi: </dt><dd className="inline">{formatDateTime(competition.submissionDeadline)}</dd></div> : null}
                </dl>
                {competition.rules ? <details className="mt-3"><summary className="cursor-pointer font-semibold">Yarışma kuralları</summary><p className="mt-2 whitespace-pre-line">{competition.rules}</p></details> : null}
              </div>
            </div>
          ) : null}
          {program.teams.length ? (
            <div>
              <h3 className="mb-3 font-semibold">Takımlar</h3>
              <ul className="grid gap-2 sm:grid-cols-2">{program.teams.map((t) => <li key={t.id} className="border bg-card p-3 text-sm"><span className="font-semibold">{t.name}</span> · {t._count.members} üye</li>)}</ul>
            </div>
          ) : null}
        </div>
      </div>
    </Container>
    </section>
  );
}
