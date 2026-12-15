"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { AdminForm } from "@/components/forms/application-admin-forms";
import {
  inviteFromWaitlistAction,
  publishRankedResultsAction,
  respondToAdmissionAction,
  saveAdmissionRulesAction,
  saveCriterionAction,
  saveReviewAction,
  setManualDecisionAction,
} from "@/modules/admissions/actions";

const selectClass = "h-10 w-full border border-input bg-background px-3 text-sm";

type Criterion = { id: string; name: string; description: string | null; weight: number; maxScore: number; isActive: boolean; sortOrder: number };

export function CriterionForm({ eventId, criterion, disabled }: { eventId: string; criterion?: Criterion; disabled: boolean }) {
  const key = criterion?.id ?? "new";
  return (
    <AdminForm
      disabled={disabled}
      label={criterion ? "Kriteri güncelle" : "Kriter ekle"}
      submit={(data) =>
        saveCriterionAction(eventId, {
          id: criterion?.id,
          name: data.get("name"),
          description: data.get("description"),
          weight: data.get("weight"),
          maxScore: data.get("maxScore"),
          isActive: data.get("active") === "on",
          sortOrder: data.get("order"),
        })
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id={"criterion-name-" + key} label="Kriter adı">
          <Input id={"criterion-name-" + key} name="name" required maxLength={100} defaultValue={criterion?.name} placeholder="Örn. Motivasyon" />
        </FormField>
        <FormField id={"criterion-order-" + key} label="Sıra">
          <Input id={"criterion-order-" + key} name="order" type="number" min={0} max={1000} defaultValue={criterion?.sortOrder ?? 10} />
        </FormField>
        <FormField id={"criterion-weight-" + key} label="Ağırlık (1–100)" hint="Ağırlıklar görelidir; puan 0–100 ölçeğine çevrilir.">
          <Input id={"criterion-weight-" + key} name="weight" type="number" required min={1} max={100} defaultValue={criterion?.weight ?? 25} />
        </FormField>
        <FormField id={"criterion-max-" + key} label="En yüksek puan">
          <Input id={"criterion-max-" + key} name="maxScore" type="number" required min={1} max={100} defaultValue={criterion?.maxScore ?? 10} />
        </FormField>
      </div>
      <FormField id={"criterion-description-" + key} label="Açıklama (isteğe bağlı)">
        <Textarea id={"criterion-description-" + key} name="description" maxLength={500} rows={2} defaultValue={criterion?.description ?? ""} />
      </FormField>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={criterion?.isActive ?? true} />
        Değerlendirmede kullan
      </label>
    </AdminForm>
  );
}

export function AdmissionRulesForm({ eventId, rules, disabled }: { eventId: string; rules: { priorityGrades: number[]; gradePriorityBonus: number; previouslyNotAcceptedBonus: number; invitationResponseHours: number }; disabled: boolean }) {
  return (
    <AdminForm
      disabled={disabled}
      label="Kuralları kaydet"
      submit={(data) =>
        saveAdmissionRulesAction(eventId, {
          priorityGrades: data.getAll("priorityGrades").map(Number),
          gradePriorityBonus: data.get("gradeBonus"),
          previouslyNotAcceptedBonus: data.get("previousBonus"),
          invitationResponseHours: data.get("hours"),
        })
      }
    >
      <h2 className="font-semibold">Öncelik ve davet kuralları</h2>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Öncelikli sınıflar</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {[0, 1, 2, 3, 4, 5, 6].map((grade) => (
            <label key={grade} className="flex items-center gap-2">
              <input type="checkbox" name="priorityGrades" value={grade} defaultChecked={rules.priorityGrades.includes(grade)} />
              {grade === 0 ? "Hazırlık" : grade + ". sınıf"}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField id="grade-bonus" label="Sınıf önceliği puanı (0–50)">
          <Input id="grade-bonus" name="gradeBonus" type="number" min={0} max={50} required defaultValue={rules.gradePriorityBonus} />
        </FormField>
        <FormField id="previous-bonus" label="Önceki etkinlikte kabul edilmeyene puan (0–50)">
          <Input id="previous-bonus" name="previousBonus" type="number" min={0} max={50} required defaultValue={rules.previouslyNotAcceptedBonus} />
        </FormField>
        <FormField id="invitation-hours" label="Davet yanıt süresi (saat)">
          <Input id="invitation-hours" name="hours" type="number" min={1} max={720} required defaultValue={rules.invitationResponseHours} />
        </FormField>
      </div>
      <p className="text-xs text-muted-foreground">Öncelik puanları ağırlıklı değerlendirme puanına eklenir. 0 girilen kural uygulanmaz.</p>
    </AdminForm>
  );
}

export function ReviewForm({ eventId, applicationId, criteria, own, disabled }: { eventId: string; applicationId: string; criteria: { id: string; name: string; description: string | null; weight: number; maxScore: number }[]; own: { note: string | null; scores: { criterionId: string; score: number }[] } | null; disabled: boolean }) {
  if (!criteria.length) return <p className="border p-5 text-sm text-muted-foreground">Puanlama için önce “Değerlendirme ve sıralama” ekranında kriter tanımlayın.</p>;
  return (
    <AdminForm
      disabled={disabled}
      label={own ? "Değerlendirmemi güncelle" : "Değerlendirmemi kaydet"}
      submit={(data) => saveReviewAction(eventId, applicationId, { scores: Object.fromEntries(criteria.map((c) => [c.id, data.get("score_" + c.id)])), note: data.get("note") })}
    >
      <h2 className="font-semibold">Bağımsız değerlendirmem</h2>
      <p className="text-xs text-muted-foreground">Her organizatör kendi puanını verir; başkasının puanı değiştirilemez. Not yalnızca organizasyon ekibine görünür.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {criteria.map((c) => (
          <FormField key={c.id} id={"score-" + c.id} label={`${c.name} (0–${c.maxScore}, ağırlık ${c.weight})`} hint={c.description ?? undefined}>
            <Input id={"score-" + c.id} name={"score_" + c.id} type="number" min={0} max={c.maxScore} step={1} required defaultValue={own?.scores.find((s) => s.criterionId === c.id)?.score} />
          </FormField>
        ))}
      </div>
      <FormField id="review-note" label="Özel not (isteğe bağlı)">
        <Textarea id="review-note" name="note" maxLength={4000} rows={3} defaultValue={own?.note ?? ""} />
      </FormField>
    </AdminForm>
  );
}

export function ManualDecisionForm({ eventId, applicationId, version, decision, reason, disabled }: { eventId: string; applicationId: string; version: number; decision: string | null; reason: string | null; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Manuel kararı kaydet" submit={(data) => setManualDecisionAction(eventId, applicationId, { decision: data.get("decision"), reason: data.get("reason"), version })}>
      <h2 className="font-semibold">Gerekçeli manuel karar</h2>
      <p className="text-xs text-muted-foreground">Boş bırakılırsa sıralama önerisi uygulanır. Manuel kabul kontenjan içinde önce koltuk alır; gerekçe denetim kaydına yazılır.</p>
      <FormField id="manual-decision" label="Karar">
        <select id="manual-decision" name="decision" className={selectClass} defaultValue={decision ?? ""}>
          <option value="">Sıralamaya bırak</option>
          <option value="ACCEPTED">Kabul (asil)</option>
          <option value="WAITLISTED">Yedek</option>
          <option value="REJECTED">Ret</option>
        </select>
      </FormField>
      <FormField id="manual-reason" label="Gerekçe">
        <Textarea id="manual-reason" name="reason" maxLength={2000} rows={2} defaultValue={reason ?? ""} />
      </FormField>
    </AdminForm>
  );
}

function useActionNotice() {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  return { notice, setNotice, view: notice ? <Alert tone={notice.ok ? "success" : "danger"}>{notice.text}</Alert> : null };
}

export function PublishResultsButton({ eventId, count, disabled }: { eventId: string; count: number; disabled: boolean }) {
  const router = useRouter();
  const { setNotice, view } = useActionNotice();
  return (
    <div className="grid gap-3">
      <ConfirmDialog
        trigger={<Button variant="pixel" disabled={disabled || count === 0}>Sıralamaya göre sonuçları yayınla</Button>}
        title="Sonuçlar yayınlansın mı?"
        description={<p>{count} başvurunun sonucu bu ekrandaki öneriye göre açıklanacak, asil adaylara süreli katılım daveti ve tüm adaylara bildirim gönderilecek. Yayınlanan sonuç geri alınamaz.</p>}
        confirmLabel="Yayınla"
        onConfirm={async () => {
          const result = await publishRankedResultsAction(eventId);
          if (!result.ok) return result.error;
          setNotice({ ok: true, text: result.message ?? "Sonuçlar yayınlandı." });
          router.refresh();
        }}
      />
      {view}
    </div>
  );
}

export function InviteWaitlistButton({ eventId, category, label, disabled }: { eventId: string; category: "PROGRAMMER" | "DESIGNER"; label: string; disabled: boolean }) {
  const router = useRouter();
  const { setNotice, view } = useActionNotice();
  return (
    <div className="grid gap-3">
      <ConfirmDialog
        trigger={<Button variant="secondary" disabled={disabled}>{label}</Button>}
        title="Yedek listeden davet"
        description={<p>Boş kontenjan varsa bu kategorideki sıradaki yedek adaya süreli katılım daveti gönderilir.</p>}
        confirmLabel="Davet et"
        onConfirm={async () => {
          const result = await inviteFromWaitlistAction(eventId, category);
          if (!result.ok) return result.error;
          setNotice({ ok: true, text: result.message ?? "Davet gönderildi." });
          router.refresh();
        }}
      />
      {view}
    </div>
  );
}

export function AdmissionResponse({ slug, deadlineText }: { slug: string; deadlineText: string }) {
  const { notice, setNotice, view } = useActionNotice();
  const [busy, setBusy] = useState(false);
  const respond = async (decision: "confirm" | "decline") => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await respondToAdmissionAction(slug, decision);
      if (!result.ok) setNotice({ ok: false, text: result.error });
      else if (result.data.status === "EXPIRED") setNotice({ ok: false, text: "Davetin yanıt süresi dolmuş; davet geçersiz oldu." });
      else {
        setNotice({
          ok: true,
          text:
            result.data.status === "DECLINED"
              ? "Yanıtın kaydedildi. Yerin yedek listedeki adaya verilecek."
              : result.data.activation === "existing_account"
                ? "Katılımın onaylandı. Mevcut hesabınla giriş yapabilirsin."
                : result.data.activation === "sent"
                  ? "Katılımın onaylandı. Hesap etkinleştirme bağlantın e-posta kuyruğuna alındı."
                  : "Katılımın onaylandı. Etkinleştirme bağlantısı hazırlanamadı; organizasyon ekibi yeniden gönderecek.",
        });
      }
    } catch {
      setNotice({ ok: false, text: "Yanıt kaydedilemedi. Tekrar dene." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-5 grid gap-3 border-t pt-5">
      <p className="text-sm">Yanıt için son tarih: <strong>{deadlineText}</strong></p>
      {notice?.ok ? null : (
        <div className="flex flex-wrap gap-3">
          <Button variant="pixel" disabled={busy} onClick={() => respond("confirm")}>Katılımımı onaylıyorum</Button>
          <ConfirmDialog
            trigger={<Button variant="outline" disabled={busy}>Katılamayacağım</Button>}
            title="Davet reddedilsin mi?"
            description={<p>Bu işlem geri alınamaz; yerin yedek listedeki adaya verilir.</p>}
            confirmLabel="Daveti reddet"
            destructive
            onConfirm={async () => { await respond("decline"); }}
          />
        </div>
      )}
      {view}
    </div>
  );
}
