"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import {
  addDefaultCriteriaAction, assignAllJuryAction, castVoteAction, publishResultsAction, reopenEvaluationAction, saveAwardAction, saveCriterionAction, saveEvaluationAction, setAssignmentAction, setResultsScheduledAction, unpublishResultsAction,
} from "@/modules/jury/actions";

type Criterion = { id: string; name: string; description: string | null; maxScore: number; weight: number; sortOrder: number; isActive: boolean };

export function CriterionForm({ eventId, criterion, locked, disabled }: { eventId: string; criterion?: Criterion; locked: boolean; disabled: boolean }) {
  const key = criterion?.id ?? "new";
  return (
    <AdminForm disabled={disabled || (!criterion && locked)} label={criterion ? "Ölçütü kaydet" : "Ölçüt ekle"} submit={(d) => saveCriterionAction(eventId, criterion?.id ?? null, { name: d.get("name"), description: d.get("description"), maxScore: d.get("maxScore"), weight: d.get("weight"), sortOrder: d.get("sortOrder"), isActive: criterion ? d.get("isActive") === "on" : true })}>
      <div className="grid gap-3 md:grid-cols-[1fr_7rem_7rem_6rem]">
        <FormField id={"crit-name-" + key} label="Ölçüt"><Input id={"crit-name-" + key} name="name" required minLength={2} maxLength={80} defaultValue={criterion?.name} /></FormField>
        <FormField id={"crit-max-" + key} label="En yüksek puan"><Input id={"crit-max-" + key} name="maxScore" type="number" min={1} max={100} required defaultValue={criterion?.maxScore ?? 10} readOnly={locked} /></FormField>
        <FormField id={"crit-weight-" + key} label="Ağırlık"><Input id={"crit-weight-" + key} name="weight" type="number" min={1} max={100} required defaultValue={criterion?.weight ?? 20} readOnly={locked} /></FormField>
        <FormField id={"crit-order-" + key} label="Sıra"><Input id={"crit-order-" + key} name="sortOrder" type="number" min={0} max={1000} defaultValue={criterion?.sortOrder ?? 100} /></FormField>
      </div>
      <FormField id={"crit-desc-" + key} label="Açıklama (jüriye gösterilir)"><Input id={"crit-desc-" + key} name="description" maxLength={300} defaultValue={criterion?.description ?? ""} /></FormField>
      {criterion ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={criterion.isActive} disabled={locked} />Etkin</label> : null}
    </AdminForm>
  );
}
export function DefaultCriteriaButton({ eventId }: { eventId: string }) {
  return <ActionButton variant="default" action={() => addDefaultCriteriaAction(eventId)} label="Önerilen 5 ölçütü ekle" />;
}

export function AssignmentToggle({ eventId, juryId, gameId, active, label, disabled }: { eventId: string; juryId: string; gameId: string; active: boolean; label: string; disabled?: boolean }) {
  return <ActionButton variant={active ? "default" : "outline"} disabled={disabled} action={() => setAssignmentAction(eventId, { juryId, gameId, active: !active })} label={label} />;
}
export function AssignAllButton({ eventId, disabled }: { eventId: string; disabled?: boolean }) {
  return <ActionButton variant="default" disabled={disabled} action={() => assignAllJuryAction(eventId)} label="Tüm jüriyi tüm oyunlara ata" confirm={{ title: "Toplu jüri ataması yapılsın mı?", description: "Etkinlikteki tüm jüri üyeleri, çıkar çatışması olanlar hariç, teslim edilen tüm oyunlara atanır ve bilgilendirilir." }} />;
}

/** Jüri değerlendirme formu: taslak kaydetme ve onaylama ayrı düğmeler; onaydan sonra değiştirilemez. */
const noopSubscribe = () => () => {};

export function EvaluationForm({ assignmentId, criteria, scores, comment, version }: { assignmentId: string; criteria: { id: string; name: string; description: string | null; maxScore: number; weight: number }[]; scores: Record<string, number>; comment: string | null; version: number }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; fields?: Record<string, string[]> } | null>(null);
  const router = useRouter();
  // Sayfa etkileşimli olmadan basılan düğme işlemi kaybeder; form o ana kadar kilitli kalır.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  async function send(form: HTMLFormElement, submit: boolean) {
    const data = new FormData(form);
    const values = Object.fromEntries(criteria.map((c) => { const raw = String(data.get("score_" + c.id) ?? "").trim(); return [c.id, raw === "" ? null : Number(raw)]; }));
    setBusy(true); setNotice(null);
    try {
      const r = await saveEvaluationAction(assignmentId, { scores: values, comment: data.get("comment"), submit, version });
      setNotice(r.ok ? { ok: true, text: submit ? "Değerlendirme onaylandı ve kilitlendi." : "Taslak kaydedildi." } : { ok: false, text: r.error, fields: r.fieldErrors });
      if (r.ok) router.refresh();
    } catch { setNotice({ ok: false, text: "İşlem tamamlanamadı." }); } finally { setBusy(false); }
  }
  return (
    <form className="grid gap-4 border bg-card p-5" onSubmit={(e) => { e.preventDefault(); void send(e.currentTarget, false); }}>
      <fieldset disabled={busy || !hydrated} className="grid gap-4">
        {criteria.map((c) => (
          <FormField key={c.id} id={"score-" + c.id} label={`${c.name} (0–${c.maxScore}, ağırlık ${c.weight})`} hint={c.description ?? undefined} error={notice?.fields?.["score_" + c.id]?.[0]}>
            <Input id={"score-" + c.id} name={"score_" + c.id} type="number" min={0} max={c.maxScore} step={1} defaultValue={scores[c.id] ?? ""} className="max-w-32" />
          </FormField>
        ))}
        <FormField id="eval-comment" label="Yorum (yalnızca organizatör görür)"><Textarea id="eval-comment" name="comment" rows={4} maxLength={4000} defaultValue={comment ?? ""} /></FormField>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="outline">{busy ? "Kaydediliyor…" : "Taslağı kaydet"}</Button>
          <Button type="button" onClick={(e) => { const form = e.currentTarget.form; if (form) void send(form, true); }}>Onayla ve gönder</Button>
        </div>
        <p className="text-xs text-muted-foreground">Onayladıktan sonra puanlar değiştirilemez; gerekirse organizatör değerlendirmeyi gerekçeyle yeniden açabilir.</p>
      </fieldset>
      {notice ? <Alert tone={notice.ok ? "success" : "danger"}>{notice.text}</Alert> : null}
    </form>
  );
}

export function ReopenEvaluationForm({ eventId, evaluationId }: { eventId: string; evaluationId: string }) {
  return (
    <AdminForm label="Yeniden aç" submit={(d) => reopenEvaluationAction(eventId, evaluationId, { reason: d.get("reason") })}>
      <FormField id={"reopen-" + evaluationId} label="Gerekçe"><Input id={"reopen-" + evaluationId} name="reason" required minLength={10} maxLength={500} /></FormField>
    </AdminForm>
  );
}

type AwardValues = { id: string; name: string; description: string | null; sortOrder: number; gameId: string | null; isActive: boolean };
export function AwardForm({ eventId, award, games, disabled }: { eventId: string; award?: AwardValues; games: { id: string; title: string }[]; disabled: boolean }) {
  const key = award?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={award ? "Ödülü kaydet" : "Ödül ekle"} submit={(d) => saveAwardAction(eventId, award?.id ?? null, { name: d.get("name"), description: d.get("description"), sortOrder: d.get("sortOrder"), gameId: d.get("gameId"), isActive: award ? d.get("isActive") === "on" : true })}>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_6rem]">
        <FormField id={"award-name-" + key} label="Ödül"><Input id={"award-name-" + key} name="name" required minLength={2} maxLength={80} defaultValue={award?.name} placeholder="Birincilik" /></FormField>
        <FormField id={"award-game-" + key} label="Oyun"><select id={"award-game-" + key} name="gameId" className={selectClass} defaultValue={award?.gameId ?? ""}><option value="">Henüz verilmedi</option>{games.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></FormField>
        <FormField id={"award-order-" + key} label="Sıra"><Input id={"award-order-" + key} name="sortOrder" type="number" min={0} max={1000} defaultValue={award?.sortOrder ?? 10} /></FormField>
      </div>
      <FormField id={"award-desc-" + key} label="Açıklama (isteğe bağlı)"><Input id={"award-desc-" + key} name="description" maxLength={300} defaultValue={award?.description ?? ""} /></FormField>
      {award ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={award.isActive} />Etkin</label> : null}
    </AdminForm>
  );
}

export function PublishResultsButton({ eventId, disabled }: { eventId: string; disabled?: boolean }) {
  return <ActionButton variant="default" disabled={disabled} action={() => publishResultsAction(eventId)} label="Sonuçları yayınla" confirm={{ title: "Sonuçlar yayınlansın mı?", description: "Sıralama ve ödüller herkese açılır; yayından sonra ödüller kilitlenir ve takımlara e-posta gider. Yayın yalnızca gerekçeyle geri alınabilir." }} />;
}
export function ScheduleResultsButton({ eventId, scheduled, disabled }: { eventId: string; scheduled: boolean; disabled?: boolean }) {
  return <ActionButton disabled={disabled} action={() => setResultsScheduledAction(eventId, !scheduled)} label={scheduled ? "Zamanlanmış yayını iptal et" : "Açıklama tarihinde yayınla"} />;
}
export function UnpublishResultsForm({ eventId }: { eventId: string }) {
  return (
    <AdminForm label="Sonuç yayınını geri al" submit={(d) => unpublishResultsAction(eventId, { reason: d.get("reason") })}>
      <FormField id="unpublish-reason" label="Gerekçe"><Input id="unpublish-reason" name="reason" required minLength={10} maxLength={500} /></FormField>
    </AdminForm>
  );
}

export function VoteButton({ gameId, label }: { gameId: string; label: string }) {
  return <ActionButton variant="default" action={() => castVoteAction(gameId)} label={label} />;
}
