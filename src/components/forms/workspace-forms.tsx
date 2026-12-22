"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import {
  addDevlogAction, closeSupportAction, createSupportRequestAction, extendCompetitionAction, hideDevlogAction, replySupportAction, saveCompetitionAction, saveTaskAction,
} from "@/modules/workspace/actions";

type Person = { id: string; name: string };
export const TASK_STATUS_LABELS = { TODO: "Yapılacak", IN_PROGRESS: "Devam ediyor", DONE: "Tamamlandı" } as const;

export function TaskForm({ teamId, members, task }: { teamId: string; members: Person[]; task?: { id: string; title: string; description: string | null; status: keyof typeof TASK_STATUS_LABELS; dueAt: string; version: number; assigneeId: string | null } }) {
  const key = task?.id ?? "new";
  return (
    <AdminForm label={task ? "Görevi kaydet" : "Görev ekle"} submit={(d) => saveTaskAction(teamId, task?.id ?? null, { title: d.get("title"), description: d.get("description"), assigneeId: d.get("assigneeId"), status: d.get("status"), dueAt: d.get("dueAt"), version: task?.version ?? 0 })}>
      <div className="grid gap-3 md:grid-cols-4">
        <FormField id={"task-title-" + key} label="Görev"><Input id={"task-title-" + key} name="title" required minLength={2} maxLength={150} defaultValue={task?.title} /></FormField>
        <FormField id={"task-assignee-" + key} label="Sorumlu"><select id={"task-assignee-" + key} name="assigneeId" className={selectClass} defaultValue={task?.assigneeId ?? ""}><option value="">Atanmadı</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></FormField>
        <FormField id={"task-status-" + key} label="Durum"><select id={"task-status-" + key} name="status" className={selectClass} defaultValue={task?.status ?? "TODO"}>{Object.entries(TASK_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></FormField>
        <FormField id={"task-due-" + key} label="Son tarih"><Input id={"task-due-" + key} name="dueAt" type="datetime-local" defaultValue={task?.dueAt} /></FormField>
      </div>
      <FormField id={"task-desc-" + key} label="Açıklama (isteğe bağlı)"><Textarea id={"task-desc-" + key} name="description" rows={2} maxLength={2000} defaultValue={task?.description ?? ""} /></FormField>
    </AdminForm>
  );
}

export function DevlogForm({ teamId }: { teamId: string }) {
  return (
    <AdminForm label="Devlog paylaş" submit={(d) => addDevlogAction(teamId, { title: d.get("title"), body: d.get("body"), imageUrl: d.get("imageUrl") })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="devlog-title" label="Başlık"><Input id="devlog-title" name="title" required minLength={3} maxLength={150} /></FormField>
        <FormField id="devlog-image" label="Görsel adresi (isteğe bağlı)"><Input id="devlog-image" name="imageUrl" type="url" maxLength={500} placeholder="https://…" /></FormField>
      </div>
      <FormField id="devlog-body" label="Neler yaptınız?"><Textarea id="devlog-body" name="body" required minLength={10} maxLength={8000} rows={4} /></FormField>
    </AdminForm>
  );
}
export function HideDevlogButton({ teamId, devlogId }: { teamId: string; devlogId: string }) {
  return <ActionButton variant="ghost" action={() => hideDevlogAction(teamId, devlogId)} label="Gizle" />;
}

export function SupportForm({ teamId, instructors }: { teamId: string; instructors: Person[] }) {
  return (
    <AdminForm label="Destek iste" submit={(d) => createSupportRequestAction(teamId, { title: d.get("title"), description: d.get("description"), instructorId: d.get("instructorId") })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="support-title" label="Konu"><Input id="support-title" name="title" required minLength={3} maxLength={150} /></FormField>
        <FormField id="support-instructor" label="Eğitmen"><select id="support-instructor" name="instructorId" className={selectClass}><option value="">Fark etmez (tüm eğitmenler)</option>{instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></FormField>
      </div>
      <FormField id="support-desc" label="Sorun"><Textarea id="support-desc" name="description" required minLength={10} maxLength={4000} rows={3} /></FormField>
    </AdminForm>
  );
}
export function SupportReplyForm({ teamId, requestId }: { teamId: string; requestId: string }) {
  return (
    <AdminForm label="Yanıtla" submit={(d) => replySupportAction(teamId, requestId, { body: d.get("body") })}>
      <FormField id={"reply-" + requestId} label="Yanıt"><Textarea id={"reply-" + requestId} name="body" required minLength={2} maxLength={4000} rows={2} /></FormField>
    </AdminForm>
  );
}
export function CloseSupportButton({ teamId, requestId }: { teamId: string; requestId: string }) {
  return <ActionButton variant="ghost" action={() => closeSupportAction(teamId, requestId)} label="Talebi kapat" />;
}

export function CompetitionForm({ eventId, value, disabled }: { eventId: string; value: { theme: string | null; themeDescription: string | null; themeRevealAt: string; rules: string | null; version: number }; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Yarışma ayarlarını kaydet" submit={(d) => saveCompetitionAction(eventId, { theme: d.get("theme"), themeDescription: d.get("themeDescription"), themeRevealAt: d.get("themeRevealAt"), rules: d.get("rules"), version: value.version })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="comp-theme" label="Yarışma teması" hint="Açıklanma anına kadar katılımcılara ve genel siteye gönderilmez."><Input id="comp-theme" name="theme" maxLength={120} defaultValue={value.theme ?? ""} /></FormField>
        <FormField id="comp-reveal" label="Tema açıklanma zamanı" hint="Boşsa yarışma başlangıcında açıklanır."><Input id="comp-reveal" name="themeRevealAt" type="datetime-local" defaultValue={value.themeRevealAt} /></FormField>
      </div>
      <FormField id="comp-desc" label="Tema açıklaması"><Textarea id="comp-desc" name="themeDescription" rows={2} maxLength={2000} defaultValue={value.themeDescription ?? ""} /></FormField>
      <FormField id="comp-rules" label="Yarışma kuralları" hint="Genel sitede ve takım çalışma alanında gösterilir."><Textarea id="comp-rules" name="rules" rows={5} maxLength={8000} defaultValue={value.rules ?? ""} /></FormField>
    </AdminForm>
  );
}
export function ExtensionForm({ eventId, ends, deadline, disabled }: { eventId: string; ends: string; deadline: string; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Süreyi uzat" submit={(d) => extendCompetitionAction(eventId, { competitionEndsAt: d.get("ends"), submissionDeadline: d.get("deadline"), reason: d.get("reason") })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id="ext-ends" label="Yeni yarışma bitişi"><Input id="ext-ends" name="ends" type="datetime-local" required defaultValue={ends} /></FormField>
        <FormField id="ext-deadline" label="Yeni teslim son tarihi"><Input id="ext-deadline" name="deadline" type="datetime-local" required defaultValue={deadline} /></FormField>
        <FormField id="ext-reason" label="Gerekçe"><Input id="ext-reason" name="reason" required minLength={5} maxLength={500} /></FormField>
      </div>
      <p className="text-xs text-muted-foreground">Tarihler yalnızca ileri alınabilir. Katılımcılara e-posta gider; önceki değerler değişiklik geçmişinde kalır.</p>
    </AdminForm>
  );
}
