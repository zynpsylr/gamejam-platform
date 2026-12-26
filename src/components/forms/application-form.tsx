"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { UploadError, withDirectUpload } from "@/lib/direct-upload";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { applicationEmailSchema, applicationSchema } from "@/modules/applications/schemas";
import { submitApplicationAction } from "@/modules/applications/actions";
import { OPTIONAL_APPLICATION_KEYS, type FormFieldDefinition } from "@/config/application-fields";

export type ApplicationInitial = { fullName: string; studentNumber: string; phone: string; facultyId: string; departmentId: string; departmentName: string; grade: number; gpa: string; category: string; github: string; portfolio: string; hasGameExperience: string; technologies: string; motivation: string; version: number; answers: Record<string, string> };
type FacultyOption = { id: string; name: string; departments: { id: string; name: string }[] };
const selectClass = "h-10 w-full border border-input bg-background px-3 text-sm";
export function ApplicationForm({ slug, email, emailLocked, domains, faculties, fields, initial, transcriptName, canEdit }: { slug: string; email: string; emailLocked: boolean; domains: string[]; faculties: FacultyOption[]; fields: FormFieldDefinition[]; initial?: ApplicationInitial; transcriptName?: string; canEdit: boolean }) {
  const [facultyId, setFacultyId] = useState(initial?.facultyId ?? "");
  const fileInput = useRef<HTMLInputElement>(null);
  const [departmentId, setDepartmentId] = useState(initial?.departmentId ?? "");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false); const router = useRouter();
  const departments = faculties.find(f => f.id === facultyId)?.departments ?? [];
  const error = (key: string) => errors[key]?.[0];
  const optionalValue = (key: string) => (initial as unknown as Record<string, string> | undefined)?.[key] ?? "";
  return <form onSubmit={async e => {
    e.preventDefault(); const data = new FormData(e.currentTarget); setErrors({}); setNotice(null);
    const answers = Object.fromEntries(fields.filter(f => !(OPTIONAL_APPLICATION_KEYS as readonly string[]).includes(f.key)).map(f => [f.key, String(data.get("custom_" + f.key) ?? "")]));
    const parsed = applicationSchema.safeParse({ ...Object.fromEntries(data), answers });
    const parsedEmail = applicationEmailSchema.safeParse(data.get("email"));
    const emailError = !parsedEmail.success ? parsedEmail.error.issues[0].message : domains.includes(parsedEmail.data.split("@")[1]) ? null : "Üniversite e-posta adresini yaz: " + domains.map(d => "@" + d).join(", ");
    if (!parsed.success || emailError) { setErrors({ ...(parsed.success ? {} : parsed.error.flatten().fieldErrors as Record<string, string[]>), ...(emailError ? { email: [emailError] } : {}) }); setNotice({ ok: false, text: "İşaretlenen alanları kontrol et." }); return; }
    const file = data.get("transcript");
    if (!initial && (!(file instanceof File) || !file.size)) { setErrors({ transcript: ["Transkript zorunludur."] }); return; }
    if (file instanceof File && file.size > 10 * 1024 * 1024) { setErrors({ transcript: ["Dosya en fazla 10 MB olabilir."] }); return; }
    data.set("answers", JSON.stringify(answers));
    setBusy(true);
    try {
      const result = await submitApplicationAction(slug, await withDirectUpload(data, { purpose: "transcript", slug }));
      if (result.ok) { if (fileInput.current) fileInput.current.value = ""; setNotice({ ok: true, text: initial ? "Başvurun güncellendi. Özeti e-postana da gönderiyoruz." : "Başvurun kaydedildi. Takip bağlantını e-postana da gönderiyoruz." }); router.refresh(); }
      else { setNotice({ ok: false, text: result.error }); setErrors(result.fieldErrors ?? {}); }
    } catch (error) { setNotice({ ok: false, text: error instanceof UploadError ? error.message : "Başvuru kaydedilemedi. Lütfen tekrar dene." }); } finally { setBusy(false); }
  }} className="grid gap-8">
    {notice ? <Alert tone={notice.ok ? "success" : "danger"}>{notice.text}</Alert> : null}
    <input type="hidden" name="version" value={initial?.version ?? 0} />
    <fieldset disabled={!canEdit || busy} className="grid gap-8">
      <section className="application-form-section"><h2>01 <span>Kişisel bilgilerin</span></h2><div className="application-fields">
        <FormField id="fullName" label="Ad soyad *" error={error("fullName")}><Input id="fullName" name="fullName" required autoComplete="name" maxLength={120} defaultValue={initial?.fullName} /></FormField>
        <FormField id="studentNumber" label="Öğrenci numarası *" error={error("studentNumber")}><Input id="studentNumber" name="studentNumber" required inputMode="numeric" pattern="[0-9]{6,20}" defaultValue={initial?.studentNumber} /></FormField>
        <FormField id="phone" label="Telefon *" error={error("phone")}><Input id="phone" name="phone" type="tel" required autoComplete="tel" defaultValue={initial?.phone} /></FormField>
        <FormField id="email" label="Üniversite e-postan *" error={error("email")} hint={emailLocked ? "Bu adres başvuruna bağlı, değiştirilemez." : "İzin verilen adres: " + domains.map(d => "@" + d).join(", ")}><Input id="email" name="email" type="email" required autoComplete="email" maxLength={254} readOnly={emailLocked} defaultValue={email} placeholder={"ogrencinumaran@" + (domains[0] ?? "baun.edu.tr")} /></FormField>
      </div></section>
      <section className="application-form-section"><h2>02 <span>Öğrencilik bilgilerin</span></h2><div className="application-fields">
        <FormField id="facultyId" label="Fakülte / yüksekokul *" error={error("facultyId")}><select className={selectClass} id="facultyId" name="facultyId" required value={facultyId} onChange={e => { setFacultyId(e.target.value); setDepartmentId(""); }}><option value="">Fakülte / yüksekokul seç</option>{faculties.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></FormField>
        <FormField id="departmentId" label="Bölüm *" error={error("departmentId")}><select className={selectClass} id="departmentId" name="departmentId" value={departmentId} onChange={e => setDepartmentId(e.target.value)}><option value="">Bölümüm listede yok / bölüm adını yazacağım</option>{departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></FormField>
        {!departmentId ? <FormField id="departmentName" label="Bölümünün adı *" error={error("departmentName")} hint="Listede bulunmayan bölümün, transkript üzerinden organizasyon ekibince kontrol edilir."><Input id="departmentName" name="departmentName" required minLength={3} maxLength={150} defaultValue={initial?.departmentName} /></FormField> : <input type="hidden" name="departmentName" value="" />}
        <FormField id="grade" label="Sınıf *" error={error("grade")}><select className={selectClass} id="grade" name="grade" required defaultValue={initial?.grade ?? ""}><option value="">Sınıf seç</option><option value="0">Hazırlık</option>{[1, 2, 3, 4, 5, 6].map(g => <option key={g} value={g}>{g}. sınıf</option>)}</select></FormField>
        <FormField id="gpa" label="Genel not ortalaması *" error={error("gpa")} hint="4'lük sistemde, örneğin 3,25."><Input id="gpa" name="gpa" required inputMode="decimal" placeholder="0,00 – 4,00" defaultValue={initial?.gpa} /></FormField>
        <FormField id="category" label="Başvuru kategorisi *" error={error("category")}><select className={selectClass} id="category" name="category" required defaultValue={initial?.category ?? ""}><option value="">Kategori seç</option><option value="PROGRAMMER">Programcı</option><option value="DESIGNER">Tasarımcı</option></select></FormField>
      </div>
      <FormField id="transcript" label={initial ? "Transkriptini değiştir (isteğe bağlı)" : "Transkript *"} error={error("transcript")} hint="PDF, en fazla 10 MB. Dosyan herkese açık yayınlanmaz."><div className="application-upload"><Upload size={22} aria-hidden /><Input ref={fileInput} id="transcript" name="transcript" type="file" accept=".pdf,application/pdf" required={!initial} />{transcriptName ? <p className="text-xs text-muted-foreground">Mevcut: {transcriptName}. Yeni dosya seçmezsen korunur.</p> : null}</div></FormField>
      <p className="text-xs leading-relaxed text-muted-foreground">Gönderdiğinde e-posta adresin, öğrenci numaran ve dosyan otomatik kontrol edilir. Aktif BAÜN öğrencisi olduğunu ise organizasyon ekibi transkriptinden kontrol eder.</p>
      </section>
      {fields.length ? <section className="application-form-section"><h2>03 <span>Seni biraz tanıyalım</span></h2><div className="grid gap-5">{fields.map(field => {
        const builtIn = (OPTIONAL_APPLICATION_KEYS as readonly string[]).includes(field.key);
        const name = builtIn ? field.key : "custom_" + field.key;
        const value = builtIn ? optionalValue(field.key) : initial?.answers[field.key] ?? "";
        return <FormField key={field.id} id={name} label={field.label + (field.required ? " *" : " (isteğe bağlı)")} error={error(name)}>
          {field.type === "LONG_TEXT" ? <Textarea id={name} name={name} rows={4} maxLength={4000} required={field.required} defaultValue={value} />
            : field.type === "SELECT" || field.type === "BOOLEAN" ? <select className={selectClass} id={name} name={name} required={field.required} defaultValue={value}><option value="">Seçim yap</option>{field.type === "BOOLEAN" ? <><option value="yes">Evet</option><option value="no">Hayır</option></> : field.options.map(option => <option key={option} value={option}>{option}</option>)}</select>
            : <Input id={name} name={name} type={["github", "portfolio"].includes(field.key) ? "url" : field.type === "NUMBER" ? "number" : "text"} step={field.type === "NUMBER" ? "any" : undefined} maxLength={4000} required={field.required} defaultValue={value} />}
        </FormField>;
      })}</div></section> : null}
      <div className="flex items-center justify-between gap-4 border-t pt-6"><span className="text-xs text-muted-foreground">* Zorunlu alanlar</span><Button variant="pixel" size="lg" type="submit" disabled={!canEdit || busy}><Save aria-hidden />{busy ? "Kaydediliyor…" : initial ? "Başvuruyu güncelle" : "Başvurumu gönder"}</Button></div>
    </fieldset>
  </form>;
}
