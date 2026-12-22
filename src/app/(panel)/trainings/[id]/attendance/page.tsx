import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { ManualAttendanceForm, QrPanel, SessionForm } from "@/components/forms/training-forms";
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_TONES } from "@/config/training";
import { requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getTrainingAttendanceSheet } from "@/modules/attendance/queries";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Yoklama" };

export default async function TrainingAttendancePage({ params }: PageProps<"/trainings/[id]/attendance">) {
  const id = uuidParamOr404((await params).id);
  const { access, participants, sessions } = await or404(getTrainingAttendanceSheet(await requireActor(), id));
  const cancelled = access.training.status === "CANCELLED";
  return (
    <>
      <PageHeader title={"Yoklama · " + access.training.title} description="QR ile yoklama alın veya listeden elle işaretleyin. Her değişiklik geçmişiyle saklanır." actions={<Link href={"/trainings/" + id} className="text-sm underline">Eğitime dön</Link>} />
      {!cancelled ? <div className="mb-8"><SessionForm trainingId={id} defaultStart={toLocalDateTimeInput(access.training.startsAt)} /></div> : null}
      {!sessions.length ? <p className="text-sm text-muted-foreground">Henüz yoklama oturumu yok. Her ders bloğu için bir oturum ekleyin.</p> : null}
      {sessions.map((s) => {
        const byUser = new Map(s.attendances.map((a) => [a.userId, a]));
        const counted = s.attendances.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
        return (
          <section key={s.id} className="mb-10 border bg-card p-4">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{s.title} · {formatDateTime(s.startsAt)}</h2>
              <p className="text-sm text-muted-foreground">Katılan {counted} / {participants.length}</p>
            </div>
            {!cancelled ? <div className="mb-4"><QrPanel trainingId={id} sessionId={s.id} open={s.qrOpen} /></div> : null}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted"><tr>{["Katılımcı", "Durum", "Yoklama", "Son değişiklikler"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
                <tbody>
                  {participants.map((p) => {
                    const a = byUser.get(p.id);
                    return (
                      <tr key={p.id} className="border-b align-top">
                        <td className="p-2">{p.name}<p className="text-xs text-muted-foreground">{p.email}</p></td>
                        <td className="p-2">{a ? <><Badge tone={ATTENDANCE_STATUS_TONES[a.status]}>{ATTENDANCE_STATUS_LABELS[a.status]}</Badge><p className="mt-1 text-xs text-muted-foreground">{a.method === "QR" ? "QR" : "Elle"}{a.checkedInAt ? " · " + formatDateTime(a.checkedInAt) : ""}</p></> : <Badge>Kayıt yok</Badge>}</td>
                        <td className="p-2">{!cancelled ? <ManualAttendanceForm trainingId={id} sessionId={s.id} userId={p.id} name={p.name} current={a?.status ?? null} /> : null}</td>
                        <td className="p-2 text-xs text-muted-foreground">{a?.history.map((h) => <p key={h.id}>{formatDateTime(h.createdAt)} · {h.changedBy?.name ?? "Katılımcı"}: {h.fromStatus ? ATTENDANCE_STATUS_LABELS[h.fromStatus] + " → " : ""}{ATTENDANCE_STATUS_LABELS[h.toStatus]}{h.reason ? " (" + h.reason + ")" : ""}</p>)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!participants.length ? <p className="p-3 text-sm text-muted-foreground">Etkinlikte henüz katılımcı yok.</p> : null}
            </div>
          </section>
        );
      })}
    </>
  );
}
