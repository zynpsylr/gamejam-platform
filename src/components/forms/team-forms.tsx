"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ImageUpload } from "@/components/forms/image-upload";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import {
  addDefaultCreativeFieldsAction, changeMemberAction, finalizeTeamsAction, previewTeamsAction, publishTeamsAction,
  saveCreativeFieldAction, saveMyCreativeInputsAction, saveTeamRulesAction, updateTeamLogoAction, updateTeamProfileAction,
} from "@/modules/teams/actions";

const TYPE_LABELS = { TEXT: "Kavram (kısa metin)", COLOR: "Renk", SENTENCE: "Cümle" } as const;

export function TeamRulesForm({ eventId, rules, disabled }: { eventId: string; rules: { teamCount: number; programmersPerTeam: number; designersPerTeam: number }; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Kuralları kaydet" submit={(d) => saveTeamRulesAction(eventId, { teamCount: d.get("teamCount"), programmersPerTeam: d.get("p"), designersPerTeam: d.get("d") })}>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField id="team-count" label="Takım sayısı"><Input id="team-count" name="teamCount" type="number" min={0} max={200} required defaultValue={rules.teamCount} /></FormField>
        <FormField id="team-p" label="Takım başına programcı"><Input id="team-p" name="p" type="number" min={0} max={20} required defaultValue={rules.programmersPerTeam} /></FormField>
        <FormField id="team-d" label="Takım başına tasarımcı"><Input id="team-d" name="d" type="number" min={0} max={20} required defaultValue={rules.designersPerTeam} /></FormField>
      </div>
      <p className="text-xs text-muted-foreground">Takım büyüklüğü = programcı + tasarımcı. Yeterli aday yoksa takım oluşturulmaz.</p>
    </AdminForm>
  );
}

export function PreviewTeamsButton({ eventId, again, disabled }: { eventId: string; again: boolean; disabled: boolean }) {
  return <ActionButton variant="default" action={() => previewTeamsAction(eventId)} label={again ? "Yeniden oluştur" : "Takımları oluştur (ön izleme)"} disabled={disabled} />;
}
export function FinalizeTeamsButton({ eventId, generationId }: { eventId: string; generationId: string }) {
  return <ActionButton variant="default" action={() => finalizeTeamsAction(eventId, generationId)} label="Bu dağılımı kesinleştir" confirm={{ title: "Takım dağılımı kesinleştirilsin mi?", description: "Bu ön izleme etkinliğin takımları olarak kaydedilir. Sonradan değişiklik yalnızca üye bazında ve denetim kaydıyla yapılabilir." }} />;
}
export function PublishTeamsButton({ eventId, disabled }: { eventId: string; disabled: boolean }) {
  return <ActionButton variant="default" action={() => publishTeamsAction(eventId)} label="Takımları katılımcılara yayınla" disabled={disabled} confirm={{ title: "Takımlar katılımcılara açıklansın mı?", description: "Tüm katılımcılar takımlarını görür ve bildirim alır. Bu işlem geri alınamaz." }} />;
}

export function MemberChangeForm({ eventId, people, teams }: { eventId: string; people: { id: string; name: string; team: string | null }[]; teams: { id: string; name: string }[] }) {
  return (
    <AdminForm label="Değişikliği kaydet" submit={(d) => changeMemberAction(eventId, { userId: d.get("userId"), toTeamId: d.get("toTeamId"), reason: d.get("reason") })}>
      <h3 className="font-semibold">Gerekçeli üye değişikliği</h3>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField id="mc-user" label="Katılımcı"><select id="mc-user" name="userId" required className={selectClass}>{people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.team ?? "takımsız"}</option>)}</select></FormField>
        <FormField id="mc-team" label="Yeni takım"><select id="mc-team" name="toTeamId" className={selectClass}><option value="">Takımdan çıkar</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></FormField>
        <FormField id="mc-reason" label="Gerekçe"><Input id="mc-reason" name="reason" required minLength={5} maxLength={500} placeholder="Örn. Etkinlikten ayrıldı" /></FormField>
      </div>
      <p className="text-xs text-muted-foreground">Çıkarılan veya taşınan kişinin eski takımdaki yetkileri hemen kalkar; geçmiş kayıt saklanır.</p>
    </AdminForm>
  );
}

type Field = { id: string; label: string; type: "TEXT" | "COLOR" | "SENTENCE"; required: boolean; isActive: boolean; sortOrder: number };
export function CreativeFieldForm({ eventId, field, disabled }: { eventId: string; field?: Field; disabled: boolean }) {
  const key = field?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={field ? "Güncelle" : "Alan ekle"} submit={(d) => saveCreativeFieldAction(eventId, { id: field?.id, label: d.get("label"), type: d.get("type"), required: d.get("required") === "on", isActive: d.get("active") === "on", sortOrder: d.get("order") })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id={"cf-label-" + key} label="Alan adı"><Input id={"cf-label-" + key} name="label" required minLength={2} maxLength={60} defaultValue={field?.label} /></FormField>
        <FormField id={"cf-type-" + key} label="Tür"><select id={"cf-type-" + key} name="type" className={selectClass} defaultValue={field?.type ?? "TEXT"}>{Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></FormField>
        <FormField id={"cf-order-" + key} label="Sıra"><Input id={"cf-order-" + key} name="order" type="number" min={0} max={1000} defaultValue={field?.sortOrder ?? 60} /></FormField>
      </div>
      <div className="flex gap-6 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="required" defaultChecked={field?.required ?? true} />Zorunlu</label><label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={field?.isActive ?? true} />Formda göster</label></div>
    </AdminForm>
  );
}
export function DefaultCreativeFieldsButton({ eventId }: { eventId: string }) {
  return <ActionButton action={() => addDefaultCreativeFieldsAction(eventId)} label="Varsayılan alanları ekle (2 kavram, 2 renk, 1 cümle)" />;
}

export function CreativeInputsForm({ eventId, fields, open }: { eventId: string; fields: { id: string; label: string; type: "TEXT" | "COLOR" | "SENTENCE"; required: boolean; value: string }[]; open: boolean }) {
  const [colors, setColors] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === "COLOR").map((f) => [f.id, f.value || "#3A86FF"])));
  return (
    <AdminForm disabled={!open} label="Girdilerimi kaydet" submit={(d) => saveMyCreativeInputsAction(eventId, { values: Object.fromEntries(fields.map((f) => [f.id, String(d.get("f_" + f.id) ?? "")])) })}>
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((f) => (
          <FormField key={f.id} id={"ci-" + f.id} label={f.label + (f.required ? "" : " (isteğe bağlı)")}>
            {f.type === "COLOR" ? (
              <div className="flex items-center gap-3">
                <input id={"ci-" + f.id} name={"f_" + f.id} type="color" value={colors[f.id]} onChange={(e) => setColors({ ...colors, [f.id]: e.target.value })} className="h-10 w-16 cursor-pointer border border-input bg-background" />
                <span className="font-mono text-sm uppercase">{colors[f.id]}</span>
              </div>
            ) : f.type === "SENTENCE" ? (
              <Textarea id={"ci-" + f.id} name={"f_" + f.id} rows={2} maxLength={200} required={f.required} defaultValue={f.value} />
            ) : (
              <Input id={"ci-" + f.id} name={"f_" + f.id} maxLength={40} required={f.required} defaultValue={f.value} />
            )}
          </FormField>
        ))}
      </div>
    </AdminForm>
  );
}

export function TeamProfileForm({ team }: { team: { id: string; name: string; logoUrl: string | null; bio: string | null; githubUrl: string | null; version: number } }) {
  return (
    <div className="grid gap-4">
    <div className="border bg-card p-5"><ImageUpload id={"tp-logo-" + team.id} label="Takım logosu" hint="Oyununuz yayınlandığında oyun sayfasında da görünür." value={team.logoUrl} action={updateTeamLogoAction.bind(null, team.id)} /></div>
    <AdminForm label="Takım profilini kaydet" submit={(d) => updateTeamProfileAction(team.id, { name: d.get("name"), bio: d.get("bio"), githubUrl: d.get("githubUrl"), version: team.version })}>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id={"tp-name-" + team.id} label="Takım adı"><Input id={"tp-name-" + team.id} name="name" required minLength={2} maxLength={60} defaultValue={team.name} /></FormField>
        <FormField id={"tp-gh-" + team.id} label="GitHub deposu (isteğe bağlı)"><Input id={"tp-gh-" + team.id} name="githubUrl" type="url" maxLength={500} defaultValue={team.githubUrl ?? ""} placeholder="https://github.com/…" /></FormField>
      </div>
      <FormField id={"tp-bio-" + team.id} label="Takım tanıtımı"><Textarea id={"tp-bio-" + team.id} name="bio" rows={2} maxLength={1000} defaultValue={team.bio ?? ""} /></FormField>
    </AdminForm>
    </div>
  );
}
