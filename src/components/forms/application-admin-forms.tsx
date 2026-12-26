"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { UploadError } from "@/lib/direct-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { saveApplicationSettingsAction, saveApplicationFieldAction, saveAcademicCatalogAction, reviewStudentStatusAction, publishApplicationResultAction } from "@/modules/applications/actions";
import type { FormFieldDefinition } from "@/config/application-fields";

type SubmitResult = { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };
const errorText = (r: Extract<SubmitResult, { ok: false }>) => { const first = Object.values(r.fieldErrors ?? {}).flat().find(Boolean); return first ? r.error + " " + first : r.error; };
export function AdminForm({ children, submit, label, disabled = false }: { children: ReactNode; submit: (data: FormData) => Promise<SubmitResult>; label: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState<SubmitResult | null>(null); const router = useRouter();
  return <form className="grid gap-4 border bg-card p-5" onSubmit={async e => { e.preventDefault(); const data = new FormData(e.currentTarget); setBusy(true); setNotice(null); try { const result = await submit(data); setNotice(result); if (result.ok) router.refresh(); } catch (error) { setNotice({ ok: false, error: error instanceof UploadError ? error.message : "İşlem tamamlanamadı." }); } finally { setBusy(false); } }}>
    <fieldset disabled={disabled || busy} className="grid gap-4">{children}<Button type="submit" disabled={disabled || busy}>{busy ? "Kaydediliyor…" : label}</Button></fieldset>
    {notice ? <Alert tone={notice.ok ? "success" : "danger"}>{notice.ok ? notice.message ?? "Kaydedildi." : errorText(notice)}</Alert> : null}
  </form>;
}
export function ApplicationSettingsForm({ eventId, isEnabled, domains, disabled }: { eventId: string; isEnabled: boolean; domains: string[]; disabled: boolean }) {
  return <AdminForm disabled={disabled} label="Başvuru ayarlarını kaydet" submit={data => saveApplicationSettingsAction(eventId, { isEnabled: data.get("enabled") === "on", allowedEmailDomains: String(data.get("domains")).split(",").map(s => s.trim()).filter(Boolean) })}>
    <h2 className="font-semibold">Başvuru erişimi</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={isEnabled} />Başvuru modülü bu etkinlikte etkin</label>
    <FormField id="email-domains" label="İzin verilen öğrenci e-posta alanları" hint="Virgülle ayırın. Teams hesabı ile e-posta hesabı aynı kabul edilmez."><Input id="email-domains" name="domains" required defaultValue={domains.join(", ")} /></FormField><p className="text-xs text-muted-foreground">Başvuru almak için ayrıca etkinlik yayında, başvuru aşamasında ve tarih aralığında olmalı.</p>
  </AdminForm>;
}
export function ApplicationFieldForm({ eventId, field, disabled }: { eventId: string; field?: FormFieldDefinition; disabled: boolean }) {
  return <AdminForm disabled={disabled} label={field ? "Alanı güncelle" : "Yeni alan ekle"} submit={data => saveApplicationFieldAction(eventId, { key: data.get("key"), label: data.get("label"), type: data.get("type"), required: data.get("required") === "on", isActive: data.get("active") === "on", options: String(data.get("options")).split("\n").map(s => s.trim()).filter(Boolean), sortOrder: Number(data.get("order")) })}>
    <div className="grid gap-4 md:grid-cols-2"><FormField id={"key-" + (field?.id ?? "new")} label="Alan anahtarı (İngilizce)"><Input id={"key-" + (field?.id ?? "new")} name="key" required defaultValue={field?.key} readOnly={!!field} placeholder="preferredEngine" /></FormField><FormField id={"label-" + (field?.id ?? "new")} label="Görünen başlık"><Input id={"label-" + (field?.id ?? "new")} name="label" required defaultValue={field?.label} /></FormField>
    <FormField id={"type-" + (field?.id ?? "new")} label="Alan türü"><select id={"type-" + (field?.id ?? "new")} name="type" className="border bg-background p-2" defaultValue={field?.type ?? "TEXT"}>{[["TEXT", "Kısa metin"], ["LONG_TEXT", "Uzun metin"], ["SELECT", "Seçim listesi"], ["BOOLEAN", "Evet / hayır"], ["NUMBER", "Sayı"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></FormField><FormField id={"order-" + (field?.id ?? "new")} label="Sıra"><Input id={"order-" + (field?.id ?? "new")} type="number" name="order" defaultValue={field?.sortOrder ?? 60} min={0} max={1000} /></FormField></div>
    <FormField id={"options-" + (field?.id ?? "new")} label="Liste seçenekleri (her satıra bir seçenek)"><Textarea id={"options-" + (field?.id ?? "new")} name="options" defaultValue={field?.options.join("\n") ?? ""} /></FormField>
    <div className="flex gap-6 text-sm"><label className="flex items-center gap-2"><input name="required" type="checkbox" defaultChecked={field?.required} />Zorunlu</label><label className="flex items-center gap-2"><input name="active" type="checkbox" defaultChecked={field?.isActive ?? true} />Formda göster</label></div>
  </AdminForm>;
}
export function AcademicCatalogForm({ eventId, disabled }: { eventId: string; disabled: boolean }) {
  return <AdminForm disabled={disabled} label="Akademik listeyi kaydet" submit={data => saveAcademicCatalogAction(eventId, { facultyName: data.get("faculty"), departmentName: data.get("department"), isActive: data.get("active") === "on" })}>
    <h2 className="font-semibold">Fakülte / bölüm ekle veya pasifleştir</h2><p className="text-xs text-muted-foreground">Aynı adla kaydedersen mevcut kayıt güncellenir. Bölüm boşsa fakülte; doluysa o fakülteye ait bölüm işlenir. Geçmiş başvurular silinmez.</p>
    <FormField id="catalog-faculty" label="Fakülte / yüksekokul adı"><Input id="catalog-faculty" name="faculty" required maxLength={150} /></FormField><FormField id="catalog-department" label="Bölüm adı (isteğe bağlı)"><Input id="catalog-department" name="department" maxLength={150} /></FormField><label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked />Aktif</label>
  </AdminForm>;
}
export function StudentReviewForm({ eventId, applicationId, version, status, note, disabled }: { eventId: string; applicationId: string; version: number; status: string; note: string | null; disabled: boolean }) {
  return <AdminForm disabled={disabled} label="Öğrencilik kontrolünü kaydet" submit={data => reviewStudentStatusAction(eventId, applicationId, { status: data.get("status"), note: data.get("note"), version })}>
    <h2 className="font-semibold">Öğrencilik kontrolü</h2><p className="text-xs text-muted-foreground">Transkript ve öğrenci bilgilerini kontrol ederek karar verin. Bu işlem OBS entegrasyonu değildir.</p><FormField id="student-status" label="Kontrol sonucu"><select className="border bg-background p-2" id="student-status" name="status" defaultValue={status}><option value="PENDING">Bekliyor</option><option value="VERIFIED">Doğrulandı</option><option value="REJECTED">Doğrulanamadı</option></select></FormField><FormField id="student-note" label="Kontrol açıklaması" hint="Doğrulanamadı durumunda başvuru sahibine gösterilir."><Textarea id="student-note" name="note" defaultValue={note ?? ""} maxLength={2000} /></FormField>
  </AdminForm>;
}
export function ApplicationResultForm({ eventId, applicationId, version, disabled }: { eventId: string; applicationId: string; version: number; disabled: boolean }) {
  return <AdminForm disabled={disabled} label="Sonucu başvuru sahibine yayınla" submit={data => publishApplicationResultAction(eventId, applicationId, { status: data.get("status"), message: data.get("message"), version })}>
    <h2 className="font-semibold">Sonuç yayınlama</h2><p className="text-xs text-muted-foreground">Yalnızca aday değerlendirme / katılım onayı aşamasında kullanılabilir. Kabul için öğrencilik doğrulaması ve kategori kontenjanı sunucuda kontrol edilir. Yayınlanan sonuç bu ekrandan değiştirilemez.</p><FormField id="result-status" label="Başvuru sonucu"><select className="border bg-background p-2" id="result-status" name="status"><option value="ACCEPTED">Kabul</option><option value="WAITLISTED">Yedek</option><option value="REJECTED">Ret</option></select></FormField><FormField id="result-message" label="Başvuru sahibine açıklama"><Textarea id="result-message" name="message" required minLength={5} maxLength={2000} /></FormField>
  </AdminForm>;
}
