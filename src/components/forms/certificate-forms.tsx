"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import { KIND_LABELS } from "@/modules/certificates/schemas";
import { addDefaultTemplatesAction, issueCertificatesAction, revokeCertificateAction, saveTemplateAction } from "@/modules/certificates/actions";

type Template = { id: string; name: string; kind: keyof typeof KIND_LABELS; title: string; body: string; signatory1Name: string | null; signatory1Title: string | null; signatory2Name: string | null; signatory2Title: string | null; isActive: boolean; version: number };

export function TemplateForm({ eventId, template, disabled }: { eventId: string; template?: Template; disabled: boolean }) {
  const k = template?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={template ? "Şablonu kaydet" : "Şablon oluştur"} submit={(d) => saveTemplateAction(eventId, template?.id ?? null, {
      name: d.get("name"), kind: d.get("kind"), title: d.get("title"), body: d.get("body"), signatory1Name: d.get("s1n"), signatory1Title: d.get("s1t"), signatory2Name: d.get("s2n"), signatory2Title: d.get("s2t"), isActive: template ? d.get("isActive") === "on" : true, version: template?.version ?? 0,
    })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id={"tpl-name-" + k} label="Şablon adı"><Input id={"tpl-name-" + k} name="name" required maxLength={100} defaultValue={template?.name} /></FormField>
        <FormField id={"tpl-kind-" + k} label="Tür"><select id={"tpl-kind-" + k} name="kind" className={selectClass} defaultValue={template?.kind ?? "PARTICIPATION"}>{Object.entries(KIND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></FormField>
        <FormField id={"tpl-title-" + k} label="Belge başlığı"><Input id={"tpl-title-" + k} name="title" required maxLength={80} defaultValue={template?.title} /></FormField>
      </div>
      <FormField id={"tpl-body-" + k} label="Metin" hint="Yer tutucular: {{ad}}, {{etkinlik}}, {{rol}}, {{odul}}, {{tarih}}"><Textarea id={"tpl-body-" + k} name="body" required rows={3} maxLength={800} defaultValue={template?.body} /></FormField>
      <div className="grid gap-3 md:grid-cols-4">
        <FormField id={"tpl-s1n-" + k} label="1. imzacı"><Input id={"tpl-s1n-" + k} name="s1n" maxLength={80} defaultValue={template?.signatory1Name ?? ""} /></FormField>
        <FormField id={"tpl-s1t-" + k} label="1. imzacı unvanı"><Input id={"tpl-s1t-" + k} name="s1t" maxLength={80} defaultValue={template?.signatory1Title ?? ""} /></FormField>
        <FormField id={"tpl-s2n-" + k} label="2. imzacı"><Input id={"tpl-s2n-" + k} name="s2n" maxLength={80} defaultValue={template?.signatory2Name ?? ""} /></FormField>
        <FormField id={"tpl-s2t-" + k} label="2. imzacı unvanı"><Input id={"tpl-s2t-" + k} name="s2t" maxLength={80} defaultValue={template?.signatory2Title ?? ""} /></FormField>
      </div>
      {template ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={template.isActive} />Etkin</label> : null}
      <p className="text-xs text-muted-foreground">Şablon değişikliği yalnızca bundan sonra verilecek belgeleri etkiler; verilmiş belgelerin içeriği değişmez.</p>
    </AdminForm>
  );
}
export function DefaultTemplatesButton({ eventId }: { eventId: string }) {
  return <ActionButton variant="default" action={() => addDefaultTemplatesAction(eventId)} label="Önerilen şablonları ekle" />;
}
export function IssueButton({ eventId, templateId, eligible, disabled }: { eventId: string; templateId: string; eligible: number; disabled?: boolean }) {
  return <ActionButton variant="default" disabled={disabled || !eligible} action={() => issueCertificatesAction(eventId, templateId)} label={`Hak sahiplerine ver (${eligible})`} />;
}
export function RevokeForm({ eventId, certificateId }: { eventId: string; certificateId: string }) {
  return (
    <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">İptal et</summary>
      <div className="mt-2"><AdminForm label="Sertifikayı iptal et" submit={(d) => revokeCertificateAction(eventId, certificateId, { reason: d.get("reason") })}>
        <FormField id={"revoke-" + certificateId} label="Gerekçe"><Input id={"revoke-" + certificateId} name="reason" required minLength={10} maxLength={500} /></FormField>
      </AdminForm></div>
    </details>
  );
}
