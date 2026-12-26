import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import {
  AnswerForm, CompleteTrainingButton, DurationReportForm, FeedbackForm, HideQuestionButton, MaterialForm, MaterialToggle, QuestionForm,
} from "@/components/forms/training-forms";
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_TONES, DURATION_STATUS_LABELS, DURATION_STATUS_TONES, INSTRUCTOR_ROLE_LABELS, TRAINING_STATUS_LABELS, TRAINING_STATUS_TONES } from "@/config/training";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getTrainingDetail } from "@/modules/trainings/queries";
import { formatBytes, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Eğitim" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function TrainingPage({ params }: PageProps<"/trainings/[id]">) {
  const id = uuidParamOr404((await params).id);
  const { access, training, ownFeedback, feedback, ownAttendance, ownDuration } = await or404(getTrainingDetail(await requireActor(), id));
  const staff = access.isOrganizer || access.isInstructor;
  const now = new Date();
  const active = training.status !== "CANCELLED";
  const started = training.startsAt <= now;
  const average = feedback?.length ? (feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1) : null;

  return (
    <>
      <PageHeader
        title={training.title}
        description={<span className="flex flex-wrap items-center gap-2"><span>{training.event.name}</span><Badge tone={TRAINING_STATUS_TONES[training.status]}>{TRAINING_STATUS_LABELS[training.status]}</Badge></span>}
        actions={
          <>
            {staff && active ? <Button asChild variant="outline"><Link href={"/trainings/" + id + "/attendance"}>Yoklama</Link></Button> : null}
            {access.isOrganizer ? <Button asChild variant="outline"><Link href={"/admin/events/" + training.eventId + "/trainings"}>Programı yönet</Link></Button> : null}
          </>
        }
      />
      {training.status === "CANCELLED" ? <Alert tone="danger" className="mb-6">Bu eğitim iptal edildi.</Alert> : null}

      <Section title="Bilgiler">
        <dl className="grid gap-3 border bg-card p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Zaman</dt><dd>{formatDateTime(training.startsAt)} – {formatDateTime(training.endsAt)}</dd></div>
          <div><dt className="text-muted-foreground">Yer</dt><dd>{training.location ?? "Belirtilmedi"}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted-foreground">Eğitmenler</dt><dd>{training.instructors.map((i) => i.user.name + " (" + INSTRUCTOR_ROLE_LABELS[i.role] + ")").join(", ") || "Atanmadı"}</dd></div>
          {training.description ? <div className="sm:col-span-2"><dt className="text-muted-foreground">Açıklama</dt><dd className="whitespace-pre-line">{training.description}</dd></div> : null}
        </dl>
        {staff && training.status === "SCHEDULED" ? (
          <div className="mt-3">{training.endsAt <= now ? <CompleteTrainingButton trainingId={id} /> : <p className="text-xs text-muted-foreground">Eğitim bittikten sonra “tamamlandı” olarak işaretlenebilir; eğitmenler süre bildirimini bundan sonra yapar.</p>}</div>
        ) : null}
      </Section>

      {ownAttendance ? (
        <Section title="Yoklamam">
          {ownAttendance.length ? (
            <ul className="grid gap-2">
              {ownAttendance.map((s) => {
                const record = s.attendances[0];
                return (
                  <li key={s.id} className="flex items-center justify-between border bg-card p-3 text-sm">
                    <span>{s.title} · {formatDateTime(s.startsAt)}</span>
                    {record ? <Badge tone={ATTENDANCE_STATUS_TONES[record.status]}>{ATTENDANCE_STATUS_LABELS[record.status]}</Badge> : <Badge>{s.startsAt <= now ? "Kayıt yok" : "Henüz başlamadı"}</Badge>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Bu eğitim için henüz yoklama oturumu açılmadı.</p>}
        </Section>
      ) : null}

      <Section title="Materyaller">
        {training.materials.length ? (
          <ul className="mb-4 grid gap-2">
            {training.materials.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 border bg-card p-3 text-sm">
                <span>{m.url ? <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-link underline">{m.title}</a> : <a href={"/media/materials/" + m.id} className="text-link underline">{m.title}</a>} <span className="text-xs text-muted-foreground">· {m.createdBy.name}{m.originalName ? ` · ${m.originalName} (${formatBytes(m.size ?? 0)})` : ""}</span>{!m.isActive ? <Badge className="ml-2" tone="warning">Gizli</Badge> : null}</span>
                {staff ? <MaterialToggle trainingId={id} materialId={m.id} active={m.isActive} /> : null}
              </li>
            ))}
          </ul>
        ) : <p className="mb-4 text-sm text-muted-foreground">Henüz materyal paylaşılmadı.</p>}
        {staff && active ? <MaterialForm trainingId={id} /> : null}
      </Section>

      <Section title="Soru-cevap">
        {access.isParticipant && active ? <div className="mb-4"><QuestionForm trainingId={id} /></div> : null}
        {training.questions.length ? (
          <ul className="grid gap-4">
            {training.questions.map((q) => (
              <li key={q.id} className="border bg-card p-4">
                <p className="whitespace-pre-line text-sm">{q.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">{q.author.name} · {formatDateTime(q.createdAt)}{q.isHidden ? " · gizlendi" : ""}</p>
                {q.answers.map((a) => (
                  <div key={a.id} className="mt-3 border-l-4 border-primary pl-3">
                    <p className="whitespace-pre-line text-sm">{a.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{a.author.name} · {formatDateTime(a.createdAt)}</p>
                  </div>
                ))}
                {staff && !q.isHidden ? <div className="mt-3 grid gap-2"><AnswerForm trainingId={id} questionId={q.id} /><HideQuestionButton trainingId={id} questionId={q.id} /></div> : null}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Henüz soru sorulmadı.</p>}
      </Section>

      {access.isParticipant && active ? (
        <Section title="Değerlendirmem">
          {started ? <FeedbackForm trainingId={id} current={ownFeedback} /> : <p className="text-sm text-muted-foreground">Eğitim başladıktan sonra değerlendirme yapabilirsin.</p>}
        </Section>
      ) : null}

      {feedback ? (
        <Section title={"Katılımcı değerlendirmeleri" + (average ? " · ortalama " + average + " / 5 (" + feedback.length + ")" : "")}>
          {feedback.length ? (
            <ul className="grid gap-2">
              {feedback.map((f, i) => <li key={i} className="border bg-card p-3 text-sm"><span className="font-semibold">{f.rating} / 5</span>{f.comment ? " · " + f.comment : ""}</li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Henüz değerlendirme yok.</p>}
        </Section>
      ) : null}

      {access.isInstructor ? (
        <Section title="Süre bildirimim">
          {ownDuration ? (
            <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              Bildirilen: {ownDuration.reportedMinutes} dk <Badge tone={DURATION_STATUS_TONES[ownDuration.status]}>{DURATION_STATUS_LABELS[ownDuration.status]}</Badge>
              {ownDuration.approvedMinutes !== null ? <span>· Onaylanan: {ownDuration.approvedMinutes} dk</span> : null}
              {ownDuration.reviewNote ? <span className="text-muted-foreground">· {ownDuration.reviewNote}</span> : null}
            </p>
          ) : null}
          {training.status === "COMPLETED" && ownDuration?.status !== "APPROVED" ? <DurationReportForm trainingId={id} current={ownDuration} disabled={false} /> : null}
          {training.status === "SCHEDULED" ? <p className="text-sm text-muted-foreground">Eğitim tamamlandı olarak işaretlendikten sonra gerçekleşen süreyi bildirebilirsin. Onaylanan süre hakedişine yansır; detaylar <Link href="/payments" className="underline">Hakedişlerim</Link> sayfasında.</p> : null}
        </Section>
      ) : null}
    </>
  );
}
