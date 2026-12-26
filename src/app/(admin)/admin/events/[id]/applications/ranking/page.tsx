import Link from "next/link";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getRankingPage } from "@/modules/admissions/queries";
import { PageHeader } from "@/components/shared/page-header";
import { ExportLinks } from "@/components/shared/export-links";
import { Badge } from "@/components/ui/badge";
import { AdmissionRulesForm, CriterionForm, InviteWaitlistButton, PublishResultsButton } from "@/components/forms/admission-forms";
import { ADMISSION_STATUS_LABELS, APPLICATION_STATUS_LABELS, CATEGORY_LABELS, DECISION_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { PHASE_LABELS } from "@/config/events";
import { formatDateTime } from "@/utils/format";

export const metadata = { title: "Değerlendirme ve sıralama" };

/** Binlerce başvuruda sayfa kullanılabilir kalsın: kategori başına ilk satırlar çizilir, tamamı dışa aktarımdadır. */
const VISIBLE_ROWS = 200;
const SUGGESTION_TONES = { ACCEPTED: "success", WAITLISTED: "warning", REJECTED: "danger" } as const;

export default async function RankingPage({ params }: PageProps<"/admin/events/[id]/applications/ranking">) {
  const id = uuidParamOr404((await params).id);
  const { event, ranking, published } = await or404(getRankingPage(await requireActor(), id));
  const archived = event.publishStatus === "ARCHIVED";
  const decisionPhase = event.publishStatus === "PUBLISHED" && (event.phase === "CANDIDATE_REVIEW" || event.phase === "PARTICIPATION_CONFIRMATION");
  const pendingCount = ranking.categories.reduce((sum, c) => sum + c.rows.length, 0);
  const rankedPublished = published.some((p) => p.rankPosition !== null);
  return (
    <>
      <PageHeader title="Değerlendirme ve sıralama" description={event.name + " · " + PHASE_LABELS[event.phase]} actions={<><Link href={"/admin/events/" + id + "/applications"} className="text-sm underline">Başvurulara dön</Link><ExportLinks href={"/admin/events/" + id + "/applications/ranking/export"} /></>} />

      <section aria-labelledby="sirala" className="mb-10">
        <h2 id="sirala" className="mb-2 text-xl font-semibold">Sonucu açıklanmamış başvurular ({pendingCount})</h2>
        <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
          Puan: aktif kriterlerde organizatör puanlarının ortalaması, kriter ağırlıklarıyla 0–100 ölçeğine çevrilir ve öncelik puanları eklenir. Eşitlikte not ortalaması, sonra başvuru zamanı belirleyicidir. Öneri, kontenjandan şu an tutulan koltuklar düşülerek hesaplanır.
        </p>
        {ranking.categories.map((category) => (
          <div key={category.category} className="mb-8">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="font-semibold">{CATEGORY_LABELS[category.category]}</h3>
              <p className="text-sm text-muted-foreground">Kontenjan {category.quota} · Tutulan koltuk {category.held} · Boş {Math.max(0, category.quota - category.held)}</p>
            </div>
            <div className="overflow-x-auto border">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted">
                  <tr>{["Sıra", "Aday", "Puan", "Öncelik", "Değerlendirme", "Öğrencilik", "Öneri"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {category.rows.slice(0, VISIBLE_ROWS).map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="p-3 font-semibold">{row.position ?? "—"}</td>
                      <td className="p-3"><Link className="font-semibold text-link underline" href={"/admin/events/" + id + "/applications/" + row.id}>{row.fullName}</Link><p className="mt-1 text-xs text-muted-foreground">{row.grade === 0 ? "Hazırlık" : row.grade + ". sınıf"} · GNO {row.gpa.toFixed(2)}</p></td>
                      <td className="p-3 tabular-nums">{row.score.total.toFixed(2)}</td>
                      <td className="p-3 tabular-nums">{row.score.bonus ? "+" + row.score.bonus : "—"}{row.previouslyNotAccepted ? <p className="text-xs text-muted-foreground">Önceki etkinlikte kabul edilmedi</p> : null}</td>
                      <td className="p-3">{row.score.reviewCount} organizatör</td>
                      <td className="p-3">{STUDENT_STATUS_LABELS[row.studentStatus]}</td>
                      <td className="p-3">{row.suggestion ? <Badge tone={SUGGESTION_TONES[row.suggestion]}>{DECISION_LABELS[row.suggestion]}</Badge> : <Badge>Karar yok</Badge>}<p className="mt-1 text-xs text-muted-foreground">{row.reason}</p></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {category.rows.length > VISIBLE_ROWS ? <p className="p-4 text-sm text-muted-foreground">İlk {VISIBLE_ROWS} aday gösteriliyor (toplam {category.rows.length}). Sıralama ve sonuç yayını bütün adayları kapsar; tam liste için dışa aktarın.</p> : null}
              {!category.rows.length ? <p className="p-4 text-sm text-muted-foreground">Bu kategoride sonucu bekleyen başvuru yok.</p> : null}
            </div>
          </div>
        ))}
        {decisionPhase ? <PublishResultsButton eventId={id} count={pendingCount} disabled={archived} /> : <p className="text-sm text-muted-foreground">Sonuçlar yalnızca etkinlik yayındayken, aday değerlendirme veya katılım onayı aşamasında yayınlanabilir.</p>}
      </section>

      <section aria-labelledby="yayinlanan" className="mb-10">
        <h2 id="yayinlanan" className="mb-4 text-xl font-semibold">Açıklanan sonuçlar ve katılım davetleri</h2>
        <div className="mb-4 flex flex-wrap gap-4">
          {(["PROGRAMMER", "DESIGNER"] as const).map((category) => <InviteWaitlistButton key={category} eventId={id} category={category} label={CATEGORY_LABELS[category] + " yedeğini davet et"} disabled={!decisionPhase || archived} />)}
        </div>
        <div className="overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>{["Kategori", "Sıra", "Aday", "Puan", "Sonuç", "Katılım daveti"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>
              {published.map((p) => (
                <tr key={p.id} className="border-b">
                  <td className="p-3">{CATEGORY_LABELS[p.category]}</td>
                  <td className="p-3">{p.rankPosition ?? "—"}</td>
                  <td className="p-3"><Link className="text-link underline" href={"/admin/events/" + id + "/applications/" + p.id}>{p.fullName}</Link></td>
                  <td className="p-3 tabular-nums">{p.rankScore?.toString() ?? "—"}</td>
                  <td className="p-3">{APPLICATION_STATUS_LABELS[p.status]}</td>
                  <td className="p-3">{p.admission ? <>{ADMISSION_STATUS_LABELS[p.admission.status]}<p className="text-xs text-muted-foreground">{p.admission.status === "INVITED" ? "Son tarih " + formatDateTime(p.admission.responseDeadline) : p.admission.respondedAt ? formatDateTime(p.admission.respondedAt) : ""}</p></> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!published.length ? <p className="p-4 text-sm text-muted-foreground">Henüz açıklanan sonuç yok.</p> : null}
        </div>
      </section>

      <section aria-labelledby="kriterler" className="mb-10">
        <h2 id="kriterler" className="mb-2 text-xl font-semibold">Değerlendirme kriterleri</h2>
        <p className="mb-4 text-sm text-muted-foreground">{rankedPublished ? "Sıralama ile sonuç yayınlandığı için kriterler kilitlendi." : "Puan verilmiş kriterin en yüksek puanı değiştirilemez; kriteri pasifleştirip yenisini ekleyebilirsiniz."}</p>
        <div className="grid gap-4 xl:grid-cols-2">
          {event.applicationCriteria.map((c) => <CriterionForm key={c.id} eventId={id} criterion={c} disabled={archived || rankedPublished} />)}
          <CriterionForm eventId={id} disabled={archived || rankedPublished} />
        </div>
      </section>

      <section aria-labelledby="kurallar">
        <h2 id="kurallar" className="sr-only">Öncelik ve davet kuralları</h2>
        <AdmissionRulesForm eventId={id} disabled={archived} rules={event.applicationSettings ?? { priorityGrades: [2, 3], gradePriorityBonus: 0, previouslyNotAcceptedBonus: 0, invitationResponseHours: 72 }} />
      </section>
    </>
  );
}
