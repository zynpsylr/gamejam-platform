"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import { AUDIENCE_LABELS } from "@/modules/announcements/schemas";
import { archiveAnnouncementAction, markAllNotificationsReadAction, markNotificationReadAction, publishAnnouncementAction, resetEmailTemplateAction, retryFailedEmailsAction, saveAnnouncementAction, saveEmailTemplateAction } from "@/modules/announcements/actions";

type AnnouncementValues = { id: string; title: string; body: string; audience: keyof typeof AUDIENCE_LABELS; publishAt: string; sendEmail: boolean; pinned: boolean; version: number };

export function AnnouncementForm({ eventId, announcement, disabled }: { eventId: string; announcement?: AnnouncementValues; disabled: boolean }) {
  const key = announcement?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={announcement ? "Duyuruyu kaydet" : "Duyuru oluştur"} submit={(d) => saveAnnouncementAction(eventId, announcement?.id ?? null, { title: d.get("title"), body: d.get("body"), audience: d.get("audience"), publishAt: d.get("publishAt"), sendEmail: d.get("sendEmail") === "on", pinned: d.get("pinned") === "on", version: announcement?.version ?? 0 })}>
      <div className="grid gap-3 md:grid-cols-[1fr_16rem_14rem]">
        <FormField id={"ann-title-" + key} label="Başlık"><Input id={"ann-title-" + key} name="title" required minLength={3} maxLength={150} defaultValue={announcement?.title} /></FormField>
        <FormField id={"ann-audience-" + key} label="Hedef kitle"><select id={"ann-audience-" + key} name="audience" className={selectClass} defaultValue={announcement?.audience ?? "EVENT_MEMBERS"}>{Object.entries(AUDIENCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></FormField>
        <FormField id={"ann-at-" + key} label="Zamanla (isteğe bağlı)" hint="Boşsa taslak olarak kalır."><Input id={"ann-at-" + key} name="publishAt" type="datetime-local" defaultValue={announcement?.publishAt} /></FormField>
      </div>
      <FormField id={"ann-body-" + key} label="Metin"><Textarea id={"ann-body-" + key} name="body" required minLength={10} maxLength={8000} rows={4} defaultValue={announcement?.body} /></FormField>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="sendEmail" defaultChecked={announcement?.sendEmail} />E-posta olarak da gönder</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="pinned" defaultChecked={announcement?.pinned} />Üste sabitle</label>
      </div>
    </AdminForm>
  );
}
export function PublishAnnouncementButton({ eventId, id }: { eventId: string; id: string }) {
  return <ActionButton variant="default" action={() => publishAnnouncementAction(eventId, id)} label="Şimdi yayınla" confirm={{ title: "Duyuru şimdi yayınlansın mı?", description: "Duyuru hedef kitleye hemen görünür; e-posta seçiliyse gönderim kuyruğuna alınır. Gönderilen e-posta geri alınamaz." }} />;
}
export function ArchiveAnnouncementButton({ eventId, id }: { eventId: string; id: string }) {
  return <ActionButton variant="ghost" action={() => archiveAnnouncementAction(eventId, id)} label="Arşivle" />;
}
export function MarkReadButton({ id }: { id: string }) {
  return <ActionButton variant="ghost" action={() => markNotificationReadAction(id)} label="Okundu" />;
}
export function MarkAllReadButton() {
  return <ActionButton action={() => markAllNotificationsReadAction()} label="Tümünü okundu işaretle" />;
}

export function EmailTemplateForm({ template }: { template: { key: string; label: string; vars: readonly string[]; subject: string; body: string; customized: boolean } }) {
  return (
    <div className="grid gap-2">
      <AdminForm label="Şablonu kaydet" submit={(d) => saveEmailTemplateAction({ key: template.key, subject: d.get("subject"), body: d.get("body") })}>
        <h2 className="font-semibold">{template.label}</h2>
        <p className="text-xs text-muted-foreground">Yer tutucular: {template.vars.map((v) => `{{${v}}}`).join(", ")}</p>
        <FormField id={"tpl-subject-" + template.key} label="Konu"><Input id={"tpl-subject-" + template.key} name="subject" required maxLength={200} defaultValue={template.subject} /></FormField>
        <FormField id={"tpl-body-" + template.key} label="Metin"><Textarea id={"tpl-body-" + template.key} name="body" required rows={5} maxLength={8000} defaultValue={template.body} /></FormField>
      </AdminForm>
      {template.customized ? <ActionButton variant="ghost" action={() => resetEmailTemplateAction(template.key)} label="Varsayılana döndür" /> : null}
    </div>
  );
}
export function RetryFailedEmailsButton({ count }: { count: number }) {
  return <ActionButton variant="default" disabled={!count} action={() => retryFailedEmailsAction()} label={`Başarısızları yeniden dene (${count})`} />;
}
