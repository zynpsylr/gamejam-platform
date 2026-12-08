import Link from "next/link";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getManageableApplication } from "@/modules/applications/queries";
import { PageHeader } from "@/components/shared/page-header";
import { StudentReviewForm, ApplicationResultForm } from "@/components/forms/application-admin-forms";
import { APPLICATION_STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { formatDateTime } from "@/utils/format";
export const metadata = { title: "Başvuru detayı" };
export default async function ApplicationDetailPage({ params }: PageProps<"/admin/events/[id]/applications/[applicationId]">) {
  const p = await params; const eventId = uuidParamOr404(p.id); const applicationId = uuidParamOr404(p.applicationId);
  const a = await or404(getManageableApplication(await requireActor(), eventId, applicationId));
  const archived = a.event.publishStatus === "ARCHIVED"; const resultPublished = !!a.resultPublishedAt;
  const details: [string, string][] = [["E-posta", a.email], ["E-posta doğrulama", formatDateTime(a.emailVerifiedAt)], ["Öğrenci numarası", a.studentNumber], ["Telefon", a.phone], ["Fakülte / yüksekokul", a.faculty.name], ["Bölüm", a.departmentName], ["Sınıf", a.grade === 0 ? "Hazırlık" : a.grade + ". sınıf"], ["Not ortalaması", a.gpa.toString()], ["Kategori", a.category === "PROGRAMMER" ? "Programcı" : "Tasarımcı"], ["GitHub", a.github ?? "Belirtilmedi"], ["Portfolyo", a.portfolio ?? "Belirtilmedi"], ["Oyun geliştirme deneyimi", a.hasGameExperience === null ? "Belirtilmedi" : a.hasGameExperience ? "Evet" : "Hayır"], ["Teknoloji / araçlar", a.technologies ?? "Belirtilmedi"], ["Motivasyon", a.motivation ?? "Belirtilmedi"]];
  return <><PageHeader title={a.fullName} description={a.event.name + " · " + APPLICATION_STATUS_LABELS[a.status]} actions={<Link className="text-sm underline" href={"/admin/events/" + eventId + "/applications"}>Başvurulara dön</Link>} />
    <p className="mb-5 text-sm text-link">{STUDENT_STATUS_LABELS[a.studentStatus]}</p><dl className="mb-8 grid gap-5 border p-5 md:grid-cols-2">{details.map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value}</dd></div>)}{a.answers.map((answer,i) => <div key={i}><dt className="text-xs text-muted-foreground">{answer.labelSnapshot}</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{answer.value || "Belirtilmedi"}</dd></div>)}</dl>
    <section className="mb-8 border p-5"><h2 className="font-semibold">Transkript sürümleri (özel dosyalar)</h2><ul className="mt-4 grid gap-3 text-sm">{a.files.map((file,i) => <li key={file.id}><a className="text-link underline" href={"/admin/events/" + eventId + "/applications/" + applicationId + "/files/" + file.id}>{file.originalName} · {Math.ceil(file.size / 1024)} KB · {formatDateTime(file.createdAt)}{i === 0 ? " · Güncel" : ""}</a></li>)}</ul></section>
    <div className="grid gap-5 xl:grid-cols-2"><StudentReviewForm eventId={eventId} applicationId={applicationId} version={a.version} status={a.studentStatus} note={a.studentReviewNote} disabled={archived || resultPublished} /><ApplicationResultForm eventId={eventId} applicationId={applicationId} version={a.version} disabled={archived || resultPublished || !["CANDIDATE_REVIEW", "PARTICIPATION_CONFIRMATION"].includes(a.event.phase)} /></div>
    {a.resultPublishedAt ? <p className="mt-5 border p-5 text-sm">Yayınlanan sonuç: {a.publicResult} · {formatDateTime(a.resultPublishedAt)}</p> : null}
  </>;
}
