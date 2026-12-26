import { Badge } from "@/components/ui/badge";
import { CATEGORY_LABELS } from "@/config/application-fields";
import { cn } from "@/utils/cn";

type Member = { id: string; category: "PROGRAMMER" | "DESIGNER"; leftAt: Date | null; user: { id: string; name: string; githubUrl: string | null; portfolioUrl: string | null } };
type Input = { value: string; userId: string; field: { label: string; type: "TEXT" | "COLOR" | "SENTENCE" } };

/** Takım üyeleri ve takım içi yaratıcı girdiler (renkler kare örnekle gösterilir). Üç kişilik takım masaüstünde tek satıra sığar. */
export function TeamOverview({ members, inputs }: { members: Member[]; inputs: Input[] }) {
  const byUser = new Map<string, Input[]>();
  for (const i of inputs) byUser.set(i.userId, [...(byUser.get(i.userId) ?? []), i]);
  return (
    <ul className={cn("grid gap-3 md:grid-cols-2", members.length !== 2 && members.length !== 4 && "lg:grid-cols-3")}>
      {members.map((m) => (
        <li key={m.id} className="border bg-card p-4 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-semibold">{m.user.name}<Badge>{CATEGORY_LABELS[m.category]}</Badge>{m.leftAt ? <Badge tone="danger">Ayrıldı</Badge> : null}</p>
          <p className="mt-1 text-xs">
            {m.user.githubUrl ? <a href={m.user.githubUrl} target="_blank" rel="noopener noreferrer" className="mr-3 underline">GitHub</a> : null}
            {m.user.portfolioUrl ? <a href={m.user.portfolioUrl} target="_blank" rel="noopener noreferrer" className="underline">Portfolyo</a> : null}
          </p>
          {byUser.get(m.user.id)?.length ? (
            <dl className="mt-3 grid gap-1">
              {byUser.get(m.user.id)!.map((i, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <dt className="text-muted-foreground">{i.field.label}:</dt>
                  {/* Renk örneği kullanıcı verisinden gelir (sunucuda #RRGGBB olarak doğrulanır); tema rengi değildir. */}
                  <dd className="flex items-center gap-2">{i.field.type === "COLOR" ? <span aria-hidden className="inline-block size-4 border" style={{ backgroundColor: i.value }} /> : null}{i.value}</dd>
                </div>
              ))}
            </dl>
          ) : !m.leftAt ? <p className="mt-2 text-xs text-muted-foreground">Yaratıcı girdi yok.</p> : null}
        </li>
      ))}
    </ul>
  );
}
