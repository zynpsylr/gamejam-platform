"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withDirectUpload } from "@/lib/direct-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { INSTRUCTOR_ROLE_LABELS } from "@/config/training";
import { MATERIAL_ACCEPT } from "@/config/uploads";
import {
  addMaterialAction, answerQuestionAction, askQuestionAction, cancelTrainingAction, completeTrainingAction, createTrainingAction,
  hideQuestionAction, saveFeedbackAction, setMaterialActiveAction, updateTrainingAction,
} from "@/modules/trainings/actions";
import { checkInAction, closeQrAction, createSessionAction, openQrAction, setManualAttendanceAction } from "@/modules/attendance/actions";
import { reportDurationAction } from "@/modules/payments/actions";

export const selectClass = "h-10 w-full border border-input bg-background px-3 text-sm";
type Result = { ok: true; message?: string } | { ok: false; error: string };

/**
 * Tek tıklık işlemler: sonucu gösterir, başarılıysa sayfayı sunucudan tazeler.
 * Geri alınamayan veya toplu bildirim gönderen işlemlerde `confirm` verilir; önce onay penceresi açılır.
 */
export function ActionButton({ action, label, variant = "outline", disabled, confirm }: { action: () => Promise<Result>; label: string; variant?: "outline" | "default" | "ghost"; disabled?: boolean; confirm?: { title: string; description: string } }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const run = async () => {
    const r = await action().catch(() => ({ ok: false as const, error: "İşlem tamamlanamadı." }));
    if (r.ok) router.refresh();
    return r.ok ? undefined : r.error;
  };
  if (confirm) {
    return (
      <ConfirmDialog
        title={confirm.title}
        description={confirm.description}
        confirmLabel={label}
        onConfirm={run}
        trigger={<Button type="button" size="sm" variant={variant} disabled={disabled}>{label}</Button>}
      />
    );
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <Button type="button" size="sm" variant={variant} disabled={disabled || busy} onClick={async () => { setBusy(true); setError(null); const e = await run(); setBusy(false); if (e) setError(e); }}>
        {busy ? "İşleniyor…" : label}
      </Button>
      {error ? <span role="alert" className="text-xs text-error">{error}</span> : null}
    </span>
  );
}

type StaffOption = { userId: string; name: string; role: "INSTRUCTOR" | "ASSISTANT_INSTRUCTOR" };
type TrainingValues = { id: string; title: string; description: string | null; location: string | null; startsAt: string; endsAt: string; version: number; instructors: { userId: string; role: string }[] };

export function TrainingForm({ eventId, staff, training, disabled }: { eventId: string; staff: StaffOption[]; training?: TrainingValues; disabled: boolean }) {
  const key = training?.id ?? "new";
  const assigned = new Map(training?.instructors.map((i) => [i.userId, i.role]) ?? []);
  return (
    <AdminForm
      disabled={disabled}
      label={training ? "Eğitimi güncelle" : "Eğitimi oluştur"}
      submit={(data) => {
        const payload = {
          title: data.get("title"), description: data.get("description"), location: data.get("location"), startsAt: data.get("startsAt"), endsAt: data.get("endsAt"),
          instructors: staff.filter((s) => data.get("assign_" + s.userId) === "on").map((s) => ({ userId: s.userId, role: data.get("role_" + s.userId) })),
          version: training?.version ?? 0,
        };
        return training ? updateTrainingAction(eventId, training.id, payload) : createTrainingAction(eventId, payload);
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id={"t-title-" + key} label="Eğitim başlığı"><Input id={"t-title-" + key} name="title" required minLength={3} maxLength={150} defaultValue={training?.title} /></FormField>
        <FormField id={"t-location-" + key} label="Yer (isteğe bağlı)"><Input id={"t-location-" + key} name="location" maxLength={200} defaultValue={training?.location ?? ""} placeholder="Örn. Mühendislik Fakültesi Lab 2" /></FormField>
        <FormField id={"t-start-" + key} label="Başlangıç (Türkiye saati)"><Input id={"t-start-" + key} name="startsAt" type="datetime-local" required defaultValue={training?.startsAt} /></FormField>
        <FormField id={"t-end-" + key} label="Bitiş (Türkiye saati)"><Input id={"t-end-" + key} name="endsAt" type="datetime-local" required defaultValue={training?.endsAt} /></FormField>
      </div>
      <FormField id={"t-desc-" + key} label="Açıklama (isteğe bağlı)"><Textarea id={"t-desc-" + key} name="description" rows={3} maxLength={4000} defaultValue={training?.description ?? ""} /></FormField>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Eğitmenler</legend>
        {staff.length ? staff.map((s) => (
          <div key={s.userId} className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex min-w-48 items-center gap-2"><input type="checkbox" name={"assign_" + s.userId} defaultChecked={assigned.has(s.userId)} />{s.name}</label>
            <select aria-label={s.name + " görevi"} name={"role_" + s.userId} className={selectClass + " w-48"} defaultValue={assigned.get(s.userId) ?? s.role}>
              {Object.entries(INSTRUCTOR_ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        )) : <p className="text-sm text-muted-foreground">Etkinlik ekibinde eğitmen yok. Önce etkinlik sayfasındaki “Ekip” sekmesinden eğitmen ekleyin.</p>}
      </fieldset>
      {training ? <p className="text-xs text-muted-foreground">Tarih, saat veya yer değişirse katılımcılara ve eğitmenlere e-posta bildirimi gönderilir.</p> : null}
    </AdminForm>
  );
}

export function CancelTrainingForm({ eventId, trainingId, disabled }: { eventId: string; trainingId: string; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Eğitimi iptal et" submit={(data) => cancelTrainingAction(eventId, trainingId, String(data.get("reason") ?? ""))}>
      <FormField id={"cancel-" + trainingId} label="İptal gerekçesi" hint="Katılımcılara ve eğitmenlere e-postayla iletilir. İptal geri alınamaz."><Textarea id={"cancel-" + trainingId} name="reason" required minLength={5} maxLength={1000} rows={2} /></FormField>
    </AdminForm>
  );
}

export function CompleteTrainingButton({ trainingId, disabled }: { trainingId: string; disabled?: boolean }) {
  return <ActionButton action={() => completeTrainingAction(trainingId)} label="Tamamlandı olarak işaretle" disabled={disabled} />;
}

export function MaterialForm({ trainingId }: { trainingId: string }) {
  return (
    <AdminForm label="Materyal ekle" submit={async (data) => addMaterialAction(trainingId, await withDirectUpload(data, { purpose: "material" }))}>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id="material-title" label="Materyal adı"><Input id="material-title" name="title" required minLength={2} maxLength={150} placeholder="Örn. Sunum slaytları" /></FormField>
        <FormField id="material-url" label="Bağlantı (https)" hint="Dosya yüklemiyorsan bağlantı gir."><Input id="material-url" name="url" type="url" pattern="https://.*" maxLength={500} placeholder="https://…" /></FormField>
        <FormField id="material-file" label="Dosya" hint="PDF, PPTX, DOCX, XLSX, ZIP, PNG veya JPEG; en fazla 10 MB."><Input id="material-file" name="file" type="file" accept={MATERIAL_ACCEPT} /></FormField>
      </div>
    </AdminForm>
  );
}

export function MaterialToggle({ trainingId, materialId, active }: { trainingId: string; materialId: string; active: boolean }) {
  return <ActionButton action={() => setMaterialActiveAction(trainingId, materialId, !active)} label={active ? "Gizle" : "Yeniden yayınla"} variant="ghost" />;
}

export function QuestionForm({ trainingId }: { trainingId: string }) {
  return (
    <AdminForm label="Soruyu gönder" submit={(data) => askQuestionAction(trainingId, { body: data.get("body") })}>
      <FormField id="question-body" label="Sorun" hint="Sorular eğitime katılan herkes tarafından görülür."><Textarea id="question-body" name="body" required minLength={5} maxLength={2000} rows={3} /></FormField>
    </AdminForm>
  );
}

export function AnswerForm({ trainingId, questionId }: { trainingId: string; questionId: string }) {
  return (
    <AdminForm label="Yanıtla" submit={(data) => answerQuestionAction(trainingId, questionId, { body: data.get("body") })}>
      <FormField id={"answer-" + questionId} label="Yanıt"><Textarea id={"answer-" + questionId} name="body" required minLength={2} maxLength={4000} rows={2} /></FormField>
    </AdminForm>
  );
}

export function HideQuestionButton({ trainingId, questionId }: { trainingId: string; questionId: string }) {
  return <ActionButton action={() => hideQuestionAction(trainingId, questionId)} label="Soruyu gizle" variant="ghost" />;
}

export function FeedbackForm({ trainingId, current }: { trainingId: string; current: { rating: number; comment: string | null } | null }) {
  return (
    <AdminForm label={current ? "Değerlendirmemi güncelle" : "Değerlendirmemi gönder"} submit={(data) => saveFeedbackAction(trainingId, { rating: data.get("rating"), comment: data.get("comment") })}>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Eğitime puanın</legend>
        <div className="flex gap-4 text-sm">
          {[1, 2, 3, 4, 5].map((n) => <label key={n} className="flex items-center gap-1"><input type="radio" name="rating" value={n} required defaultChecked={current?.rating === n} />{n}</label>)}
        </div>
      </fieldset>
      <FormField id="feedback-comment" label="Yorumun (isteğe bağlı)" hint="Eğitmen ve organizatörler yorumları isimsiz görür."><Textarea id="feedback-comment" name="comment" maxLength={2000} rows={3} defaultValue={current?.comment ?? ""} /></FormField>
    </AdminForm>
  );
}

export function DurationReportForm({ trainingId, current, disabled }: { trainingId: string; current: { reportedMinutes: number; instructorNote: string | null } | null; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label={current ? "Bildirimi güncelle" : "Süreyi bildir"} submit={(data) => reportDurationAction(trainingId, { minutes: data.get("minutes"), note: data.get("note") })}>
      <FormField id="duration-minutes" label="Gerçekleşen ders süresi (dakika)"><Input id="duration-minutes" name="minutes" type="number" min={1} max={1440} required defaultValue={current?.reportedMinutes} /></FormField>
      <FormField id="duration-note" label="Not (isteğe bağlı)"><Textarea id="duration-note" name="note" maxLength={1000} rows={2} defaultValue={current?.instructorNote ?? ""} /></FormField>
    </AdminForm>
  );
}

export function SessionForm({ trainingId, defaultStart }: { trainingId: string; defaultStart: string }) {
  return (
    <AdminForm label="Oturum ekle" submit={(data) => createSessionAction(trainingId, { title: data.get("title"), startsAt: data.get("startsAt") })}>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id="session-title" label="Oturum adı"><Input id="session-title" name="title" required minLength={2} maxLength={100} defaultValue="Ders" /></FormField>
        <FormField id="session-start" label="Başlangıç (geç kalma buna göre hesaplanır)"><Input id="session-start" name="startsAt" type="datetime-local" required defaultValue={defaultStart} /></FormField>
      </div>
    </AdminForm>
  );
}

/** QR yoklama: kod yalnızca açıldığı anda gösterilir; sunucuda yalnızca özeti saklanır. */
export function QrPanel({ trainingId, sessionId, open }: { trainingId: string; sessionId: string; open: boolean }) {
  const [qr, setQr] = useState<{ url: string; svg: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function start() {
    setBusy(true); setError(null);
    const r = await openQrAction(trainingId, sessionId, { minutes }).catch(() => ({ ok: false as const, error: "QR oluşturulamadı." }));
    setBusy(false);
    if (r.ok && "data" in r && r.data) setQr(r.data); else if (!r.ok) setError(r.error);
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <FormField id={"qr-minutes-" + sessionId} label="Geçerlilik (dakika)"><Input id={"qr-minutes-" + sessionId} type="number" min={1} max={120} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-28" /></FormField>
        <Button type="button" size="sm" disabled={busy} onClick={start}>{qr || open ? "Yeni QR üret" : "QR yoklamayı başlat"}</Button>
        {qr || open ? <ActionButton action={async () => { const r = await closeQrAction(trainingId, sessionId); if (r.ok) setQr(null); return r; }} label="QR yoklamayı kapat" /> : null}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {qr ? (
        <div className="grid gap-2 border bg-card p-4">
          <div className="mx-auto w-64 max-w-full bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" aria-label="Yoklama QR kodu" role="img" dangerouslySetInnerHTML={{ __html: qr.svg }} />
          <p className="break-all text-center text-xs text-muted-foreground">{qr.url}</p>
          <p className="text-center text-sm">Son geçerlilik: {new Date(qr.expiresAt).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" })} · Yeni QR üretilince eski kod geçersiz olur.</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => { setQr(null); router.refresh(); }}>Listeyi yenile</Button>
        </div>
      ) : open ? <p className="text-sm text-muted-foreground">Bu oturumda açık bir QR kodu var. Güvenlik nedeniyle kod yeniden gösterilmez; gerekiyorsa yeni QR üretin.</p> : null}
    </div>
  );
}

export function ManualAttendanceForm({ trainingId, sessionId, userId, name, current }: { trainingId: string; sessionId: string; userId: string; name: string; current: string | null }) {
  const [status, setStatus] = useState(current ?? "PRESENT");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const r = await setManualAttendanceAction(trainingId, sessionId, { userId, status, reason }).catch(() => ({ ok: false as const, error: "Kaydedilemedi." })); setBusy(false); setNotice(r); if (r.ok) { setReason(""); router.refresh(); } }}>
      <select aria-label={name + " yoklama durumu"} className={selectClass + " w-36"} value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="PRESENT">Katıldı</option><option value="LATE">Geç katıldı</option><option value="EXCUSED">Mazeretli</option><option value="ABSENT">Katılmadı</option>
      </select>
      {current ? <Input aria-label={name + " düzeltme gerekçesi"} placeholder="Düzeltme gerekçesi" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="w-48" /> : null}
      <Button type="submit" size="sm" variant="outline" disabled={busy}>{current ? "Düzelt" : "Kaydet"}</Button>
      {notice && !notice.ok ? <span role="alert" className="text-xs text-error">{notice.error}</span> : null}
    </form>
  );
}

export function CheckInButton({ token }: { token: string }) {
  const [result, setResult] = useState<{ ok: true; text: string; trainingId: string } | { ok: false; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (result?.ok) return <Alert tone="success">{result.text} <a className="underline" href={"/trainings/" + result.trainingId}>Eğitim sayfasına git</a></Alert>;
  return (
    <div className="grid gap-3">
      <Button type="button" disabled={busy} onClick={async () => {
        setBusy(true);
        const r = await checkInAction(token).catch(() => ({ ok: false as const, error: "Yoklama alınamadı." }));
        setBusy(false);
        if (r.ok && "data" in r && r.data) setResult({ ok: true, trainingId: r.data.trainingId, text: `${r.data.trainingTitle} · ${r.data.sessionTitle}: yoklaman “${r.data.status === "LATE" ? "geç katıldı" : "katıldı"}” olarak alındı.` });
        else if (!r.ok) setResult({ ok: false, text: r.error });
      }}>{busy ? "Kaydediliyor…" : "Yoklamaya katıl"}</Button>
      {result && !result.ok ? <Alert tone="danger">{result.text}</Alert> : null}
    </div>
  );
}
