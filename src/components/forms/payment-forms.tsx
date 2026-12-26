"use client";

import { Input } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import { reviewDurationAction, setInstructorRateAction, updatePaymentStatusAction } from "@/modules/payments/actions";
import { sendAttendanceWarningsAction } from "@/modules/attendance/actions";

export function RateForm({ eventId, instructors, trainings, disabled }: { eventId: string; instructors: { id: string; name: string }[]; trainings: { id: string; title: string }[]; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Ücreti kaydet" submit={(d) => setInstructorRateAction(eventId, { userId: d.get("userId"), trainingId: d.get("trainingId"), hourlyRate: d.get("hourlyRate") })}>
      <p className="text-xs text-muted-foreground">Eğitime özel ücret, genel ücrete göre önceliklidir. Yeni ücret yalnızca bundan sonra onaylanan süreler için geçerlidir.</p>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField id="rate-user" label="Eğitmen"><select id="rate-user" name="userId" required className={selectClass}>{instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></FormField>
        <FormField id="rate-training" label="Kapsam"><select id="rate-training" name="trainingId" className={selectClass}><option value="">Tüm eğitimler (genel ücret)</option>{trainings.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></FormField>
        <FormField id="rate-amount" label="Saatlik ücret (TL)"><Input id="rate-amount" name="hourlyRate" inputMode="decimal" required pattern="\d{1,8}([.,]\d{1,2})?" placeholder="750,00" /></FormField>
      </div>
    </AdminForm>
  );
}

export function DurationReviewForm({ eventId, approvalId, reported }: { eventId: string; approvalId: string; reported: number }) {
  return (
    <AdminForm label="Kararı kaydet" submit={(d) => reviewDurationAction(eventId, approvalId, { decision: d.get("decision"), approvedMinutes: d.get("decision") === "APPROVE" ? d.get("minutes") : undefined, note: d.get("note") })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id={"rv-decision-" + approvalId} label="Karar"><select id={"rv-decision-" + approvalId} name="decision" className={selectClass}><option value="APPROVE">Onayla</option><option value="REJECT">Reddet</option></select></FormField>
        <FormField id={"rv-min-" + approvalId} label="Onaylanan süre (dk)"><Input id={"rv-min-" + approvalId} name="minutes" type="number" min={0} max={1440} defaultValue={reported} /></FormField>
        <FormField id={"rv-note-" + approvalId} label="Gerekçe / not" hint="Süre değiştiriliyorsa veya reddediliyorsa yazın."><Input id={"rv-note-" + approvalId} name="note" maxLength={1000} /></FormField>
      </div>
    </AdminForm>
  );
}

export function PaymentStatusForm({ eventId, paymentId, status }: { eventId: string; paymentId: string; status: "PENDING" | "APPROVED" }) {
  return (
    <AdminForm label="Güncelle" submit={(d) => updatePaymentStatusAction(eventId, paymentId, { status: d.get("status"), note: d.get("note") })}>
      <div className="grid gap-2 md:grid-cols-2">
        <select aria-label="Ödeme durumu" name="status" className={selectClass}>{status === "PENDING" ? <option value="APPROVED">Onayla</option> : <option value="PAID">Ödendi</option>}<option value="CANCELLED">İptal et</option></select>
        <Input aria-label="Açıklama" name="note" maxLength={1000} placeholder="Açıklama (iptalde zorunlu)" />
      </div>
    </AdminForm>
  );
}

export function AttendanceWarningsButton({ eventId, count }: { eventId: string; count: number }) {
  return <ActionButton action={() => sendAttendanceWarningsAction(eventId)} label={"Koşulu sağlamayan " + count + " kişiye uyarı gönder"} disabled={!count} confirm={{ title: "Devam uyarısı gönderilsin mi?", description: "Devam şartını sağlamayan " + count + " katılımcıya e-posta ve bildirim gönderilir." }} />;
}
