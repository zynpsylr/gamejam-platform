import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { requireActor } from "@/lib/authorization";
import { getMyJuryAssignments } from "@/modules/jury/queries";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Jüri değerlendirmesi" };

export default async function JuryPage() {
  const actor = await requireActor();
  const rows = await getMyJuryAssignments(actor);
  const events = [...new Map(rows.map((r) => [r.event.id, r.event])).values()];
  return (
    <>
      <PageHeader title="Jüri değerlendirmesi" description="Size atanan oyunlar. Diğer jüri üyelerinin puanlarını göremezsiniz." />
      {!rows.length ? <p className="text-sm text-muted-foreground">Size atanmış oyun yok.</p> : null}
      {events.map((e) => {
        const own = rows.filter((r) => r.event.id === e.id);
        const w = own[0].window;
        return (
          <section key={e.id} aria-labelledby={"jury-" + e.id} className="mb-10">
            <h2 id={"jury-" + e.id} className="text-lg font-semibold">{e.name}</h2>
            <p className="mb-3 text-sm text-muted-foreground">Değerlendirme: {e.juryStartsAt ? formatDateTime(e.juryStartsAt) : "—"} – {e.juryEndsAt ? formatDateTime(e.juryEndsAt) : "—"} · {w.open ? "açık" : w.ended ? "sona erdi" : "henüz başlamadı"} · {own.filter((r) => r.evaluation?.status === "SUBMITTED").length}/{own.length} onaylandı</p>
            <ul className="grid gap-3 md:grid-cols-2">
              {own.map((r) => (
                <li key={r.id} className="border bg-card p-4">
                  <Link href={"/jury/" + r.id} className="font-semibold underline">{r.game.title}</Link>
                  <p className="text-sm text-muted-foreground">{r.game.team.name}</p>
                  <Badge className="mt-2" tone={r.evaluation?.status === "SUBMITTED" ? "success" : r.evaluation ? "warning" : "neutral"}>{r.evaluation?.status === "SUBMITTED" ? "Onaylandı" : r.evaluation ? "Taslak" : "Başlanmadı"}</Badge>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
