import { Suspense } from "react";
import Link from "next/link";
import { isSystemAdmin, requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getManageableApplication } from "@/modules/applications/queries";
import { getApplicationReviews } from "@/modules/admissions/queries";
import { ManualDecisionForm, ReviewForm } from "@/components/forms/admission-forms";
import { GithubSummaryCard } from "@/components/shared/github-summary";
import { PageHeader } from "@/components/shared/page-header";
import { StudentReviewForm, ApplicationResultForm } from "@/components/forms/application-admin-forms";
import { ADMISSION_STATUS_LABELS, APPLICATION_STATUS_LABELS, DECISION_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { formatDateTime } from "@/utils/format";
export const metadata = { title: "Başvuru detayı" };
export default async function ApplicationDetailPage({ params }: PageProps<"/admin/events/[id]/applications/[applicationId]">) {
  const p = await params; const eventId = uuidParamOr404(p.id); const applicationId = uuidParamOr404(p.applicationId);
  const actor = await requireActor();
  const a = await or404(getManageableApplication(actor, eventId, applicationId));
  const { criteria, reviews, own, admission } = await getApplicationReviews(actor, eventId, applicationId);
  const reviewOpen = ["APPLICATION", "CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"].includes(a.event.phase);
  const archived = a.event.publishStatus === "ARCHIVED"; const resultPublished = !!a.resultPublishedAt;
  const details: [string, string][] = [["E-posta", a.email], ["E-posta sahipliği", a.emailVerifiedAt ? "Takip bağlantısı açıldı · " + formatDateTime(a.emailVerifiedAt) : "E-postadaki takip bağlantısı henüz açılmadı"], ["E-posta ve öğrenci numarası", /^\d+@/.test(a.email) ? "Eşleşiyor (otomatik kontrol)" : "Adreste numara yok, transkriptten kontrol et"], ["Öğrenci numarası", a.studentNumber], ["Telefon", a.phone], ["Fakülte / yüksekokul", a.faculty.name], ["Bölüm", a.departmentName], ["Sınıf", a.grade === 0 ? "Hazırlık" : a.grade + ". sınıf"], ["Not ortalaması", a.gpa.toString()], ["Kategori", a.category === "PROGRAMMER" ? "Programcı" : "Tasarımcı"], ["GitHub", a.github ?? "Belirtilmedi"], ["Portfolyo", a.portfolio ?? "Belirtilmedi"], ["Oyun geliştirme deneyimi", a.hasGameExperience === null ? "Belirtilmedi" : a.hasGameExperience ? "Evet" : "Hayır"], ["Teknoloji / araçlar", a.technologies ?? "Belirtilmedi"], ["Motivasyon", a.motivation ?? "Belirtilmedi"]];
  return <><PageHeader title={a.fullName} description={a.event.name + " · " + APPLICATION_STATUS_LABELS[a.status]} actions={<Link className="text-sm underline" href={"/admin/events/" + eventId + "/applications"}>Başvurulara dön</Link>} />
    {a.anonymizedAt ? <p className="mb-5 border bg-muted p-4 text-sm">Saklama süresi dolduğu için bu başvurudaki kişisel veriler ve transkript {formatDateTime(a.anonymizedAt)} tarihinde silindi.</p> : null}
    <p className="mb-5 text-sm text-link">{STUDENT_STATUS_LABELS[a.studentStatus]}</p><dl className="mb-8 grid gap-5 border p-5 md:grid-cols-2">{details.map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value}</dd></div>)}{a.answers.map((answer,i) => <div key={i}><dt className="text-xs text-muted-foreground">{answer.labelSnapshot}</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{answer.value || "Belirtilmedi"}</dd></div>)}</dl>
    <section className="mb-8 border p-5"><h2 className="font-semibold">Transkript sürümleri (özel dosyalar)</h2><ul className="mt-4 grid gap-3 text-sm">{a.files.map((file,i) => <li key={file.id}><a className="text-link underline" href={"/admin/events/" + eventId + "/applications/" + applicationId + "/files/" + file.id}>{file.originalName} · {Math.ceil(file.size / 1024)} KB · {formatDateTime(file.createdAt)}{i === 0 ? " · Güncel" : ""}</a></li>)}</ul></section>
    <Suspense fallback={<p className="mb-8 border p-5 text-sm text-muted-foreground">GitHub profili yükleniyor…</p>}><GithubSummaryCard url={a.github} /></Suspense>
    <section className="mb-8" aria-labelledby="degerlendirmeler"><h2 id="degerlendirmeler" className="mb-4 text-xl font-semibold">Aday değerlendirmesi</h2>
      {reviews.length ? <div className="mb-5 overflow-x-auto border"><table className="w-full text-left text-sm"><thead className="border-b bg-muted"><tr><th className="p-3">Organizatör</th>{criteria.map(c => <th key={c.id} className="p-3">{c.name} <span className="font-normal text-muted-foreground">/{c.maxScore}</span></th>)}<th className="p-3">Özel not</th></tr></thead><tbody>{reviews.map(r => <tr key={r.id} className="border-b"><td className="p-3">{r.reviewer.name}<p className="text-xs text-muted-foreground">{formatDateTime(r.updatedAt)}</p></td>{criteria.map(c => <td key={c.id} className="p-3 tabular-nums">{r.scores.find(s => s.criterionId === c.id)?.score ?? "—"}</td>)}<td className="p-3 whitespace-pre-wrap">{r.note ?? "—"}</td></tr>)}</tbody></table></div> : <p className="mb-5 text-sm text-muted-foreground">Henüz değerlendirme yapılmadı.</p>}
      <div className="grid gap-5 xl:grid-cols-2"><ReviewForm eventId={eventId} applicationId={applicationId} criteria={criteria} own={own} disabled={archived || resultPublished || !reviewOpen} /><ManualDecisionForm eventId={eventId} applicationId={applicationId} version={a.version} decision={a.manualDecision} reason={a.manualDecisionReason} disabled={archived || resultPublished} /></div>
      {a.manualDecision ? <p className="mt-3 text-sm">Kayıtlı manuel karar: <strong>{DECISION_LABELS[a.manualDecision as keyof typeof DECISION_LABELS]}</strong> · {a.manualDecisionReason}</p> : null}
    </section>
    <h2 className="mb-4 text-xl font-semibold">Öğrencilik kontrolü ve tekil sonuç</h2>
    <div className="grid gap-5 xl:grid-cols-2"><StudentReviewForm eventId={eventId} applicationId={applicationId} version={a.version} status={a.studentStatus} note={a.studentReviewNote} disabled={archived || resultPublished} /><ApplicationResultForm eventId={eventId} applicationId={applicationId} version={a.version} disabled={archived || resultPublished || !["CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"].includes(a.event.phase)} /></div>
    {a.resultPublishedAt ? <p className="mt-5 border p-5 text-sm">Yayınlanan sonuç: {a.publicResult} · {formatDateTime(a.resultPublishedAt)}{a.rankPosition ? " · Sıra " + a.rankPosition + " · Puan " + a.rankScore?.toString() : ""}</p> : null}
    {admission ? <p className="mt-5 border p-5 text-sm">Katılım daveti: <strong>{ADMISSION_STATUS_LABELS[admission.status]}</strong>{admission.status === "INVITED" ? " · Son tarih " + formatDateTime(admission.responseDeadline) : admission.respondedAt ? " · " + formatDateTime(admission.respondedAt) : ""}{admission.user && isSystemAdmin(actor) ? <> · <Link className="text-link underline" href={"/admin/users/" + admission.user.id}>Katılımcı hesabı</Link></> : null}</p> : null}
  </>;
}
