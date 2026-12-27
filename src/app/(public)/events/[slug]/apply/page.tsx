import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { CalendarDays, ArrowLeft, Mail } from "lucide-react";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { Alert } from "@/components/ui/alert";
import { AnimatedDino } from "@/components/brand/animated-dino";
import { TrackingLinkForm } from "@/components/forms/application-tracking-forms";
import { ApplicationForm } from "@/components/forms/application-form";
import { getApplicationPage } from "@/modules/applications/queries";
import { accessCookieName, isApplicationOpen, publicApplicationEvent } from "@/modules/applications/access";
import { leaveApplicationAction } from "@/modules/applications/actions";
import { ADMISSION_STATUS_LABELS, APPLICATION_STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/config/application-fields";
import { AdmissionResponse } from "@/components/forms/admission-forms";
import { env } from "@/lib/env";
import { or404 } from "@/lib/route";
import { formatDateTime } from "@/utils/format";

export const metadata = { title: "Başvuru ve takip", robots: { index: false, follow: false } };
export default function ApplicationPage({ params }: PageProps<"/events/[slug]/apply">) {
  return <Suspense fallback={<LoadingState label="Başvuru alanı hazırlanıyor…" />}><ApplicationContent params={params} /></Suspense>;
}
async function ApplicationContent({ params }: Pick<PageProps<"/events/[slug]/apply">, "params">) {
  await connection();
  const { slug } = await params;
  const publicEvent = await or404(publicApplicationEvent(slug));
  const token = (await cookies()).get(accessCookieName(publicEvent.id))?.value;
  const { event, access, faculties, application } = await getApplicationPage(slug, token);
  const open = isApplicationOpen(event);
  const domains = event.applicationSettings?.allowedEmailDomains ?? [];
  const resultVisible = !!application?.resultPublishedAt && !["PRE_APPLICATION", "APPLICATION"].includes(event.phase);
  return <div className="application-shell"><Container>
    <Link href={"/events/" + slug} className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-link"><ArrowLeft size={16} />Etkinliğe dön</Link>
    <div className="application-layout">
      <aside className="application-sidebar"><p className="camp-section-index">Bir sonraki bölüm seninle başlıyor</p><h1 className="font-display text-4xl leading-tight">{event.name}<span className="mt-3 block text-link">Başvuru ve takip</span></h1><AnimatedDino className="application-dino" /><p className="mt-4 text-sm leading-relaxed text-muted-foreground">Programcı ya da tasarımcı; ekibindeki yerini al, birlikte bir oyun dünyası kur.</p>
      {event.applicationClosesAt ? <p className="mt-6 flex items-start gap-3 border-t pt-5 text-sm"><CalendarDays size={18} className="shrink-0 text-link" /><span>Son başvuru<br /><strong>{formatDateTime(event.applicationClosesAt)}</strong></span></p> : null}
      <ol className="application-step-list"><li data-current={!application}>Formu doldur ve gönder</li><li data-current={!!application && !resultVisible}>Ekip başvurunu incelesin</li><li data-current={resultVisible}>Sonucunu gör ve yerini onayla</li></ol>
      </aside>
      <div className="application-panel">
        {env().DEMO_LOGIN ? <Alert tone="warning" className="mb-6">Bu bir demo sitesidir: başvuruları demo hesabıyla giren herkes görebilir. Gerçek kişisel bilgi veya belge girme.</Alert> : null}
        {!application && !open ? <>
          <h2 className="mb-3 font-display text-3xl">Başvurular kapalı.</h2>
          <p className="mb-7 leading-relaxed text-muted-foreground">Şu anda yeni başvuru alınmıyor. Daha önce başvurduysan takip bağlantınla başvurunu ve sonucunu görebilirsin.</p>
          <TrackingLinkForm slug={slug} domains={domains} />
        </> : <>
          {!application ? <><h2 className="mb-3 font-display text-3xl">Önce tanışalım.</h2><p className="mb-3 leading-relaxed text-muted-foreground">Formu doldurup gönder, hepsi bu. Hesap ya da şifre oluşturman gerekmiyor.</p>
            <p className="mb-8 text-sm text-muted-foreground">Daha önce başvurdun mu? <Link href={"/events/" + slug + "/apply/track"} className="font-semibold text-link underline">Evet, başvurumu takip et</Link></p></> : null}
          {application && access ? <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b pb-5"><p className="flex items-center gap-2 text-sm"><Mail size={18} className="text-link" />{access.email}</p><form action={leaveApplicationAction.bind(null, slug)}><button type="submit" className="text-xs text-muted-foreground underline">Bu başvuru alanından çık</button></form></div> : null}
          {application ? <div className="application-status mb-7"><h2 className="font-display text-2xl">Başvurun kaydedildi.</h2><p className="mt-3 font-semibold">{resultVisible ? APPLICATION_STATUS_LABELS[application.status] : application.status === "SUBMITTED" ? "Başvuru alındı" : "İnceleniyor"}</p><p className="mt-1 text-sm text-muted-foreground">{STUDENT_STATUS_LABELS[application.studentStatus]}</p>{application.studentStatus === "REJECTED" && application.studentReviewNote ? <p className="mt-3 text-sm">{application.studentReviewNote}</p> : null}{resultVisible ? <p className="mt-3">{application.publicResult}</p> : <p className="mt-3 text-xs text-muted-foreground">Değerlendirme sonucu açıklandığında bu alanda görünecek.</p>}
            {resultVisible && application.admission ? (application.admission.status === "INVITED" && application.admission.responseDeadline > new Date()
              ? <AdmissionResponse slug={slug} deadlineText={formatDateTime(application.admission.responseDeadline)} />
              : <p className="mt-4 border-t pt-4 text-sm font-semibold"><span>{ADMISSION_STATUS_LABELS[application.admission.status === "INVITED" ? "EXPIRED" : application.admission.status]}</span>{application.admission.status === "CONFIRMED" ? <span className="block font-normal text-muted-foreground">Hesap etkinleştirme ve giriş bilgileri e-posta adresine gönderilir. <Link className="text-link underline" href="/login">Giriş yap</Link></span> : null}</p>) : null}</div> : null}
          {!open ? <Alert tone="info" className="mb-6">Başvuru dönemi kapalı. Bilgilerini görüntüleyebilirsin; güncelleme yapılamaz.</Alert> : null}
          <ApplicationForm slug={slug} email={access?.email ?? ""} emailLocked={!!application?.emailVerifiedAt} domains={domains} faculties={faculties} fields={event.applicationFields} transcriptName={application?.files[0]?.originalName} canEdit={open && !application?.resultPublishedAt} initial={application ? {
            fullName: application.fullName, studentNumber: application.studentNumber, phone: application.phone, facultyId: application.facultyId, departmentId: application.departmentId ?? "", departmentName: application.departmentName, grade: application.grade, gpa: application.gpa.toString(), category: application.category,
            github: application.github ?? "", portfolio: application.portfolio ?? "", hasGameExperience: application.hasGameExperience === null ? "" : application.hasGameExperience ? "yes" : "no", technologies: application.technologies ?? "", motivation: application.motivation ?? "", version: application.version, answers: Object.fromEntries(application.answers.map(a => [a.field.key, a.value])),
          } : undefined} />
        </>}
      </div>
    </div>
  </Container></div>;
}
