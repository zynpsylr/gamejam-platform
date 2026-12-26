"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm, type FieldValues, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import type { EventPhase, EventPublishStatus, Role } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/states";
import { FormField } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { ImageUpload } from "@/components/forms/image-upload";
import { applyFieldErrors } from "@/components/forms/apply-field-errors";
import { PHASE_LABELS, PHASE_ORDER, PUBLISH_STATUS_LABELS } from "@/config/events";
import { PUBLISHABLE_ROLES, ROLE_LABELS } from "@/config/roles";
import { DISPLAY_FONT_LABELS } from "@/config/event-theme";
import { HOME_SECTION_LABELS, HOME_SECTIONS, type HomeSection } from "@/config/home-sections";
import { APP_TIME_ZONE } from "@/utils/datetime";
import {
  addFaqAction,
  addMemberAction,
  changePhaseAction,
  changePublishStatusAction,
  createEventAction,
  deleteFaqAction,
  removeMemberAction,
  setMemberVisibilityAction,
  updateEventDatesAction,
  updateEventScheduleAction,
  updateEventGeneralAction,
  updateEventSettingsAction,
  updateEventThemeAction,
  updateEventThemeImageAction,
  updateFaqAction,
} from "@/modules/events/actions";
import {
  addMemberSchema,
  createEventSchema,
  eventDatesSchema,
  eventScheduleSchema,
  EVENT_SCHEDULE_FIELDS,
  eventFaqSchema,
  eventGeneralSchema,
  eventSettingsSchema,
  eventThemeSchema,
  type AddMemberInput,
  type CreateEventInput,
  type EventDatesInput,
  type EventScheduleInput,
  type EventFaqInput,
  type EventGeneralInput,
  type EventSettingsInput,
  type EventThemeInput,
  type ThemeImageField,
} from "@/modules/events/schemas";

type ActionResponse = { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };
type Result = { ok: boolean; message?: string; error?: string } | null;

/**
 * Ortak form kancası: istemcide Zod ile doğrular, ham değerleri server action'a gönderir
 * (sunucu aynı şemayla yeniden doğrular), sonucu ve alan hatalarını forma işler.
 */
function useActionForm<S extends z.ZodType<FieldValues, FieldValues>>(
  schema: S,
  defaultValues: z.input<S>,
  action: (values: z.input<S>) => Promise<ActionResponse>,
  options: { resetOnSuccess?: boolean } = {},
) {
  const router = useRouter();
  const [result, setResult] = useState<Result>(null);
  const form = useForm<z.input<S>, unknown, z.output<S>>({ resolver: zodResolver(schema as never) as never, defaultValues: defaultValues as never });
  const onSubmit = form.handleSubmit(async () => {
    const response = await action(form.getValues());
    setResult(response);
    if (!response.ok) {
      applyFieldErrors(form as unknown as UseFormReturn<FieldValues>, response.fieldErrors);
      return;
    }
    if (options.resetOnSuccess) form.reset();
    router.refresh();
  });
  return { form, onSubmit, result };
}

function FormCard({ children, onSubmit, result, disabled, submitting, submitLabel = "Kaydet" }: {
  children: ReactNode;
  onSubmit: () => void;
  result: Result;
  disabled?: boolean;
  submitting: boolean;
  submitLabel?: string;
}) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="grid max-w-2xl gap-4 rounded-lg border bg-card p-5"
    >
      <FormMessage result={result} />
      <fieldset disabled={disabled} className="grid gap-4">
        {children}
      </fieldset>
      {!disabled ? (
        <div>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Kaydediliyor…" : submitLabel}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

const err = (form: UseFormReturn<never>, name: string) => (form.formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;

// --- Oluşturma -----------------------------------------------------------------

export function CreateEventForm({ events, defaultCopyFrom, defaultYear }: { events: { id: string; name: string; year: number }[]; defaultCopyFrom: string; defaultYear: number }) {
  const validCopy = events.some((e) => e.id === defaultCopyFrom) ? defaultCopyFrom : "";
  const { form, onSubmit, result } = useActionForm(
    createEventSchema,
    { name: "", year: defaultYear, slug: "", summary: "", description: "", location: "", copyFromEventId: validCopy } satisfies CreateEventInput,
    createEventAction as (v: CreateEventInput) => Promise<ActionResponse>,
  );
  const f = form as unknown as UseFormReturn<never>;
  return (
    <FormCard onSubmit={onSubmit} result={result} submitting={form.formState.isSubmitting} submitLabel="Etkinliği oluştur">
      <FormField id="copyFromEventId" label="Ayarları kopyala" hint="Seçilirse kontenjan, iletişim, tema ve SSS kopyalanır. Ekip, başvuru, katılımcı, ödeme ve değerlendirme verileri kopyalanmaz.">
        <Select id="copyFromEventId" {...form.register("copyFromEventId")}>
          <option value="">Boş etkinlik</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.name} ({event.year})
            </option>
          ))}
        </Select>
      </FormField>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <FormField id="name" label="Etkinlik adı" error={err(f, "name")}>
          <Input id="name" aria-invalid={!!err(f, "name")} {...form.register("name")} />
        </FormField>
        <FormField id="year" label="Yıl" error={err(f, "year")}>
          <Input id="year" type="number" inputMode="numeric" {...form.register("year", { valueAsNumber: true })} />
        </FormField>
      </div>
      <FormField id="slug" label="Kısa ad (URL)" error={err(f, "slug")} hint="Boş bırakılırsa addan üretilir. Örnek: oyun-gelistirme-kampi-2027">
        <Input id="slug" {...form.register("slug")} />
      </FormField>
      <FormField id="location" label="Konum" error={err(f, "location")}>
        <Input id="location" {...form.register("location")} />
      </FormField>
      <FormField id="summary" label="Kısa açıklama" error={err(f, "summary")}>
        <Textarea id="summary" rows={2} {...form.register("summary")} />
      </FormField>
    </FormCard>
  );
}

// --- Sekmeler -------------------------------------------------------------------

export function EventGeneralForm({ eventId, defaultValues, disabled }: { eventId: string; defaultValues: EventGeneralInput; disabled: boolean }) {
  const { form, onSubmit, result } = useActionForm(eventGeneralSchema, defaultValues, (v) => updateEventGeneralAction(eventId, v));
  const f = form as unknown as UseFormReturn<never>;
  return (
    <FormCard onSubmit={onSubmit} result={result} disabled={disabled} submitting={form.formState.isSubmitting}>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <FormField id="name" label="Etkinlik adı" error={err(f, "name")}>
          <Input id="name" aria-invalid={!!err(f, "name")} {...form.register("name")} />
        </FormField>
        <FormField id="year" label="Yıl" error={err(f, "year")}>
          <Input id="year" type="number" inputMode="numeric" {...form.register("year", { valueAsNumber: true })} />
        </FormField>
      </div>
      <FormField id="slug" label="Kısa ad (URL)" error={err(f, "slug")}>
        <Input id="slug" aria-invalid={!!err(f, "slug")} {...form.register("slug")} />
      </FormField>
      <FormField id="location" label="Konum" error={err(f, "location")}>
        <Input id="location" {...form.register("location")} />
      </FormField>
      <FormField id="summary" label="Kısa açıklama" error={err(f, "summary")} hint="Etkinlik kartlarında görünür (en fazla 300 karakter).">
        <Textarea id="summary" rows={2} {...form.register("summary")} />
      </FormField>
      <FormField id="description" label="Açıklama" error={err(f, "description")}>
        <Textarea id="description" rows={8} {...form.register("description")} />
      </FormField>
    </FormCard>
  );
}

export function EventDatesForm({ eventId, defaultValues, disabled }: { eventId: string; defaultValues: EventDatesInput; disabled: boolean }) {
  const { form, onSubmit, result } = useActionForm(eventDatesSchema, defaultValues, (v) => updateEventDatesAction(eventId, v));
  const f = form as unknown as UseFormReturn<never>;
  const fields = [
    ["applicationOpensAt", "Başvuru açılışı"],
    ["applicationClosesAt", "Başvuru kapanışı"],
    ["startsAt", "Etkinlik başlangıcı"],
    ["endsAt", "Etkinlik bitişi"],
  ] as const;
  return (
    <FormCard onSubmit={onSubmit} result={result} disabled={disabled} submitting={form.formState.isSubmitting}>
      <p className="text-sm text-muted-foreground">Saatler Türkiye saatiyle ({APP_TIME_ZONE}) girilir. Yayınlamak için dört tarihin de dolu olması gerekir.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([name, label]) => (
          <FormField key={name} id={name} label={label} error={err(f, name)}>
            <Input id={name} type="datetime-local" aria-invalid={!!err(f, name)} {...form.register(name)} />
          </FormField>
        ))}
      </div>
    </FormCard>
  );
}

export function EventScheduleForm({ eventId, defaultValues, disabled }: { eventId: string; defaultValues: EventScheduleInput; disabled: boolean }) {
  const { form, onSubmit, result } = useActionForm(eventScheduleSchema, defaultValues, (v) => updateEventScheduleAction(eventId, v));
  const f = form as unknown as UseFormReturn<never>;
  return (
    <FormCard onSubmit={onSubmit} result={result} disabled={disabled} submitting={form.formState.isSubmitting}>
      <p className="text-sm text-muted-foreground">Kamp takvimi. Hepsi isteğe bağlıdır; boş bırakılan adım için tarih kuralı uygulanmaz. Yaratıcı girdi son tarihi geçince girdiler kilitlenir.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {EVENT_SCHEDULE_FIELDS.map(([name, label]) => (
          <FormField key={name} id={name} label={label} error={err(f, name)}>
            <Input id={name} type="datetime-local" aria-invalid={!!err(f, name)} {...form.register(name)} />
          </FormField>
        ))}
      </div>
    </FormCard>
  );
}

export function EventSettingsForm({ eventId, defaultValues, disabled }: { eventId: string; defaultValues: EventSettingsInput; disabled: boolean }) {
  const { form, onSubmit, result } = useActionForm(eventSettingsSchema, defaultValues, (v) => updateEventSettingsAction(eventId, v));
  const f = form as unknown as UseFormReturn<never>;
  return (
    <FormCard onSubmit={onSubmit} result={result} disabled={disabled} submitting={form.formState.isSubmitting}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="programmerQuota" label="Programcı kontenjanı" error={err(f, "programmerQuota")}>
          <Input id="programmerQuota" type="number" min={0} {...form.register("programmerQuota", { valueAsNumber: true })} />
        </FormField>
        <FormField id="designerQuota" label="Tasarımcı kontenjanı" error={err(f, "designerQuota")}>
          <Input id="designerQuota" type="number" min={0} {...form.register("designerQuota", { valueAsNumber: true })} />
        </FormField>
        <FormField id="contactEmail" label="İletişim e-postası" error={err(f, "contactEmail")}>
          <Input id="contactEmail" type="email" {...form.register("contactEmail")} />
        </FormField>
        <FormField id="contactPhone" label="İletişim telefonu" error={err(f, "contactPhone")}>
          <Input id="contactPhone" type="tel" {...form.register("contactPhone")} />
        </FormField>
        <FormField id="minAttendanceRate" label="Zorunlu devam oranı (%)" hint="Altında kalan katılımcılar raporda uyarıyla işaretlenir." error={err(f, "minAttendanceRate")}>
          <Input id="minAttendanceRate" type="number" min={0} max={100} {...form.register("minAttendanceRate", { valueAsNumber: true })} />
        </FormField>
        <FormField id="lateThresholdMinutes" label="Geç kalma eşiği (dakika)" hint="Oturum başlangıcından bu kadar sonra yapılan QR yoklama “geç” sayılır." error={err(f, "lateThresholdMinutes")}>
          <Input id="lateThresholdMinutes" type="number" min={0} max={120} {...form.register("lateThresholdMinutes", { valueAsNumber: true })} />
        </FormField>
        <FormField id="mediaQuotaMb" label="Galeri depolama kotası (MB)" hint="Etkinliğe yüklenen fotoğrafların toplam boyutu bu sınırı aşamaz." error={err(f, "mediaQuotaMb")}>
          <Input id="mediaQuotaMb" type="number" min={1} {...form.register("mediaQuotaMb", { valueAsNumber: true })} />
        </FormField>
      </div>
    </FormCard>
  );
}

const THEME_COLOR_FIELDS = [
  { name: "primaryColor", label: "Ana renk", hint: "Butonlar, aktif göstergeler" },
  { name: "secondaryColor", label: "İkincil renk", hint: "Çerçeveler, piksel gölge" },
  { name: "accentColor", label: "Vurgu rengi", hint: "Küçük vurgular, tamamlanan adımlar" },
  { name: "backgroundColor", label: "Sahne zemini", hint: "Ana sayfa sahnesi ve kapak" },
  { name: "surfaceColor", label: "Sahne yüzeyi", hint: "Sahnedeki tepeler, üst şerit" },
  { name: "textColor", label: "Sahne metni", hint: "Zemin ve yüzeyle en az 4.5:1 kontrast" },
] as const;

const THEME_IMAGE_FIELDS = [
  { name: "logoUrl", label: "Etkinlik logosu", hint: "Saydam zeminli PNG önerilir." },
  { name: "coverImageUrl", label: "Kapak görseli", hint: "Ana sayfa sahnesinde ve etkinlik kartında kullanılır. Boşsa kapak tema renkleriyle üretilir." },
  { name: "mascotImageUrl", label: "Maskot görseli", hint: "Boşsa varsayılan piksel dinozor kullanılır." },
] as const satisfies readonly { name: ThemeImageField; label: string; hint: string }[];

const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

/** Ana sayfa bölümlerinin sırası ve görünürlüğü. Klavyeyle de kullanılabilsin diye sürükleme yerine yukarı/aşağı düğmeleri var. */
function HomeSectionsField({ value, error, onChange }: { value: HomeSection[]; error?: string; onChange: (next: HomeSection[]) => void }) {
  const hidden = HOME_SECTIONS.filter((key) => !value.includes(key));
  const move = (index: number, by: -1 | 1) => {
    const next = [...value];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };
  return (
    <div role="group" aria-labelledby="home-sections-label" className="grid gap-2 border-t pt-4">
      <p id="home-sections-label" className="text-sm font-medium">Ana sayfa düzeni</p>
      <p className="text-xs text-muted-foreground">Etkinlik öne çıkarıldığında ana sayfadaki bölümlerin sırası. İşareti kaldırılan bölüm gizlenir.</p>
      <ol className="divide-y border bg-card">
        {[...value, ...hidden].map((key, index) => {
          const visible = index < value.length;
          return (
            <li key={key} className="flex items-center justify-between gap-3 px-3 py-1.5 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="size-4 accent-primary" checked={visible} onChange={() => onChange(visible ? value.filter((k) => k !== key) : [...value, key])} />
                {HOME_SECTION_LABELS[key]}
              </label>
              {visible ? (
                <span className="flex">
                  <Button type="button" size="icon" variant="ghost" aria-label={`${HOME_SECTION_LABELS[key]} bölümünü yukarı taşı`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`${HOME_SECTION_LABELS[key]} bölümünü aşağı taşı`} disabled={index === value.length - 1} onClick={() => move(index, 1)}><ArrowDown /></Button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      {error ? <p role="alert" className="text-sm text-error">{error}</p> : null}
    </div>
  );
}

export function EventThemeForm({ eventId, defaultValues, disabled }: { eventId: string; defaultValues: EventThemeInput; disabled: boolean }) {
  const { form, onSubmit, result } = useActionForm(eventThemeSchema, defaultValues, (v) => updateEventThemeAction(eventId, v));
  const f = form as unknown as UseFormReturn<never>;
  const values = form.watch();
  return (
    <FormCard onSubmit={onSubmit} result={result} disabled={disabled} submitting={form.formState.isSubmitting}>
      <p className="text-sm text-muted-foreground">
        Tema yalnızca bu etkinliğe uygulanır; diğer ve geçmiş etkinliklerin görünümü değişmez. Sahne renkleri ana sayfadaki etkinlik
        görselinde ve etkinlik kartının kapağında kullanılır.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {THEME_COLOR_FIELDS.map(({ name, label, hint }) => (
          <FormField key={name} id={name} label={label} hint={hint} error={err(f, name)}>
            <div className="flex gap-2">
              <input type="color" aria-label={`${label} seçici`} className="h-9 w-12 cursor-pointer rounded-md border bg-card" {...form.register(name)} />
              <Input id={name} {...form.register(name)} />
            </div>
          </FormField>
        ))}
      </div>
      {/* Önizleme: renkler kullanıcı girdisi olduğu için doğrudan style ile gösterilir. */}
      <div
        aria-hidden
        className="flex items-end justify-between gap-4 border-2 p-4"
        style={{
          background: isHex(values.backgroundColor) ? values.backgroundColor : undefined,
          color: isHex(values.textColor) ? values.textColor : undefined,
          borderColor: isHex(values.secondaryColor) ? values.secondaryColor : undefined,
        }}
      >
        <div>
          <p className="text-lg font-semibold">Sahne önizlemesi</p>
          <p className="text-sm opacity-80">Metin bu renklerle okunabilir olmalı.</p>
        </div>
        <div className="flex gap-2">
          {(["primaryColor", "accentColor", "surfaceColor"] as const).map((name) => (
            <span key={name} className="size-8" style={{ background: isHex(values[name]) ? values[name] : undefined }} />
          ))}
        </div>
      </div>
      <FormField id="displayFont" label="Başlık fontu" error={err(f, "displayFont")} hint="Yalnızca Türkçe karakterleri destekleyen, projede barındırılan piksel fontlar.">
        <Select id="displayFont" {...form.register("displayFont")}>
          {Object.entries(DISPLAY_FONT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </FormField>
      <HomeSectionsField value={values.homeSections} error={err(f, "homeSections")} onChange={(next) => form.setValue("homeSections", next, { shouldDirty: true, shouldValidate: true })} />
      {THEME_IMAGE_FIELDS.map(({ name, label, hint }) => (
        <div key={name} className="grid gap-3 border-t pt-4">
          <ImageUpload id={`${name}-file`} label={label} hint={hint} value={values[name] || null} disabled={disabled} action={(data) => updateEventThemeImageAction(eventId, name, data)} onChange={(url) => form.setValue(name, url ?? "", { shouldValidate: true })} />
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground">Dosya yerine bağlantı kullan</summary>
            <div className="mt-3">
              <FormField id={name} label={`${label} adresi`} error={err(f, name)} hint="https:// ile başlamalı; Kaydet'e basınca uygulanır.">
                <Input id={name} {...form.register(name)} />
              </FormField>
            </div>
          </details>
        </div>
      ))}
    </FormCard>
  );
}

// --- SSS ------------------------------------------------------------------------

type Faq = { id: string; question: string; answer: string; sortOrder: number };

function FaqForm({ eventId, faq, onDone }: { eventId: string; faq?: Faq; onDone?: () => void }) {
  const { form, onSubmit, result } = useActionForm(
    eventFaqSchema,
    faq ? { question: faq.question, answer: faq.answer, sortOrder: faq.sortOrder } : ({ question: "", answer: "", sortOrder: 0 } satisfies EventFaqInput),
    async (v) => {
      const response = faq ? await updateFaqAction(eventId, faq.id, v) : await addFaqAction(eventId, v);
      if (response.ok) onDone?.();
      return response;
    },
    { resetOnSuccess: !faq },
  );
  const f = form as unknown as UseFormReturn<never>;
  const prefix = faq?.id ?? "new";
  return (
    <FormCard onSubmit={onSubmit} result={result} submitting={form.formState.isSubmitting} submitLabel={faq ? "Soruyu kaydet" : "Soru ekle"}>
      <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
        <FormField id={`${prefix}-question`} label="Soru" error={err(f, "question")}>
          <Input id={`${prefix}-question`} {...form.register("question")} />
        </FormField>
        <FormField id={`${prefix}-sortOrder`} label="Sıra" error={err(f, "sortOrder")}>
          <Input id={`${prefix}-sortOrder`} type="number" min={0} {...form.register("sortOrder", { valueAsNumber: true })} />
        </FormField>
      </div>
      <FormField id={`${prefix}-answer`} label="Cevap" error={err(f, "answer")}>
        <Textarea id={`${prefix}-answer`} rows={3} {...form.register("answer")} />
      </FormField>
    </FormCard>
  );
}

export function EventFaqManager({ eventId, faqs, disabled }: { eventId: string; faqs: Faq[]; disabled: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="grid gap-6">
      {faqs.length === 0 ? (
        <EmptyState title="Henüz soru yok" description="Etkinlik sayfasında gösterilecek sık sorulan soruları ekleyin." />
      ) : (
        <ul className="grid max-w-2xl gap-3">
          {faqs.map((faq) =>
            editing === faq.id ? (
              <li key={faq.id}>
                <FaqForm eventId={eventId} faq={faq} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={faq.id} className="rounded-lg border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      <span className="mr-2 text-muted-foreground">{faq.sortOrder}.</span>
                      {faq.question}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{faq.answer}</p>
                  </div>
                  {!disabled ? (
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(faq.id)}>
                        Düzenle
                      </Button>
                      <ConfirmDialog
                        trigger={
                          <Button size="icon" variant="ghost" aria-label="Soruyu sil">
                            <Trash2 />
                          </Button>
                        }
                        title="Soru silinsin mi?"
                        description={faq.question}
                        confirmLabel="Sil"
                        destructive
                        onConfirm={async () => {
                          const response = await deleteFaqAction(eventId, faq.id);
                          if (!response.ok) return response.error;
                          router.refresh();
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      {!disabled ? (
        <div>
          <h3 className="mb-3 font-semibold">Yeni soru</h3>
          <FaqForm eventId={eventId} />
        </div>
      ) : null}
    </div>
  );
}

// --- Ekip -----------------------------------------------------------------------

type Member = { id: string; role: Role; name: string; email: string; isActive: boolean; isPublic: boolean };

/**
 * Ekip üyesinin ana sayfada (ad, fotoğraf, rol) gösterilmesi. Varsayılan kapalıdır; kişinin onayı alındıktan sonra açılır.
 */
function PublicVisibilityToggle({ eventId, member, disabled }: { eventId: string; member: Member; disabled: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title={error ?? undefined}>
      <input
        type="checkbox"
        className="size-4 cursor-pointer accent-primary"
        checked={member.isPublic}
        disabled={disabled || pending}
        aria-describedby={error ? `${member.id}-visibility-error` : undefined}
        onChange={async (e) => {
          setPending(true);
          setError(null);
          const response = await setMemberVisibilityAction(eventId, member.id, e.target.checked);
          setPending(false);
          if (!response.ok) setError(response.error);
          else router.refresh();
        }}
      />
      {member.role === "JURY" ? "Sonuçlarla birlikte göster" : "Ana sayfada göster"}
      {error ? (
        <span id={`${member.id}-visibility-error`} role="alert" className="text-error">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function EventTeamManager({ eventId, members, assignableRoles, canRemoveOrganizers, disabled }: {
  eventId: string;
  members: Member[];
  assignableRoles: AddMemberInput["role"][];
  canRemoveOrganizers: boolean;
  disabled: boolean;
}) {
  const router = useRouter();
  const { form, onSubmit, result } = useActionForm(
    addMemberSchema,
    { email: "", role: assignableRoles[0] } satisfies AddMemberInput,
    (v) => addMemberAction(eventId, v),
    { resetOnSuccess: true },
  );
  const f = form as unknown as UseFormReturn<never>;
  return (
    <div className="grid gap-6">
      {members.length === 0 ? (
        <EmptyState title="Ekip ataması yok" description="Organizatör, eğitmen ve jüri atamalarını buradan yapabilirsiniz." />
      ) : (
        <ul className="max-w-2xl divide-y rounded-lg border bg-card">
          {members.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {member.name} {!member.isActive ? <Badge tone="danger">Pasif</Badge> : null}
                </p>
                <p className="truncate text-sm text-muted-foreground">{member.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={member.role === "ORGANIZER" ? "primary" : "neutral"}>{ROLE_LABELS[member.role]}</Badge>
                {(PUBLISHABLE_ROLES as readonly Role[]).includes(member.role) ? (
                  <PublicVisibilityToggle eventId={eventId} member={member} disabled={disabled} />
                ) : null}
                {!disabled && (member.role !== "ORGANIZER" || canRemoveOrganizers) ? (
                  <ConfirmDialog
                    trigger={
                      <Button size="icon" variant="ghost" aria-label={`${member.name} atamasını kaldır`}>
                        <Trash2 />
                      </Button>
                    }
                    title="Atama kaldırılsın mı?"
                    description={`${member.name} bu etkinlikteki ${ROLE_LABELS[member.role]} rolünü ve bu role bağlı erişimini kaybeder.`}
                    confirmLabel="Atamayı kaldır"
                    destructive
                    onConfirm={async () => {
                      const response = await removeMemberAction(eventId, member.id);
                      if (!response.ok) return response.error;
                      router.refresh();
                    }}
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!disabled ? (
        <div>
          <h3 className="mb-3 font-semibold">Ekibe kullanıcı ekle</h3>
          <FormCard onSubmit={onSubmit} result={result} submitting={form.formState.isSubmitting} submitLabel="Ekle">
            <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
              <FormField id="member-email" label="Kullanıcının e-postası" error={err(f, "email")} hint="Kullanıcının sistemde hesabı olmalı.">
                <Input id="member-email" type="email" {...form.register("email")} />
              </FormField>
              <FormField id="member-role" label="Rol" error={err(f, "role")}>
                <Select id="member-role" {...form.register("role")}>
                  {assignableRoles.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </FormCard>
        </div>
      ) : null}
    </div>
  );
}

// --- Durum ----------------------------------------------------------------------

const AUDIT_LABELS: Record<string, string> = {
  "event.created": "Etkinlik oluşturuldu",
  "event.copied": "Etkinlik kopyalanarak oluşturuldu",
  "event.general_updated": "Genel bilgiler güncellendi",
  "event.dates_updated": "Tarihler güncellendi",
  "event.settings_updated": "Ayarlar güncellendi",
  "event.theme_updated": "Tema güncellendi",
  "event.publish_status_changed": "Yayın durumu değişti",
  "event.phase_changed": "Aşama değişti",
  "event.faq_created": "SSS eklendi",
  "event.faq_updated": "SSS güncellendi",
  "event.faq_deleted": "SSS silindi",
  "event.member_added": "Ekip üyesi eklendi",
  "event.member_removed": "Ekip ataması kaldırıldı",
};

const PUBLISH_ACTIONS: { from: EventPublishStatus; to: EventPublishStatus; label: string; description: string; adminOnly?: boolean; destructive?: boolean }[] = [
  { from: "DRAFT", to: "PUBLISHED", label: "Yayınla", description: "Etkinlik herkese açık sitede görünür hale gelir." },
  { from: "PUBLISHED", to: "DRAFT", label: "Taslağa al", description: "Etkinlik herkese açık siteden kaldırılır." },
  { from: "PUBLISHED", to: "ARCHIVED", label: "Arşivle", description: "Etkinlik geçmiş etkinliklere taşınır ve düzenlemeye kapanır. Yalnızca tamamlanmış etkinlikler arşivlenebilir.", destructive: true },
  { from: "ARCHIVED", to: "PUBLISHED", label: "Arşivden çıkar", description: "Etkinlik yeniden düzenlenebilir hale gelir.", adminOnly: true },
];

export function EventStatusPanel({ eventId, publishStatus, phase, isSystemAdmin, audit }: {
  eventId: string;
  publishStatus: EventPublishStatus;
  phase: EventPhase;
  isSystemAdmin: boolean;
  audit: { id: string; action: string; actorName: string; createdAt: string }[];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const index = PHASE_ORDER.indexOf(phase);
  const next = PHASE_ORDER[index + 1];
  const previous = index > 0 ? PHASE_ORDER[index - 1] : undefined;
  const run = async (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => {
    const response = await fn();
    if (!response.ok) return response.error;
    setNotice(response.message ?? null);
    router.refresh();
  };
  const dateFormatter = new Intl.DateTimeFormat("tr-TR", { timeZone: APP_TIME_ZONE, dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-6">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        <section className="rounded-lg border bg-card p-5">
          <h3 className="font-semibold">Yayın durumu</h3>
          <p className="mt-1 text-sm text-muted-foreground">Şu an: {PUBLISH_STATUS_LABELS[publishStatus]}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {PUBLISH_ACTIONS.filter(
              (a) =>
                a.from === publishStatus &&
                (!a.adminOnly || isSystemAdmin) &&
                // Aşamaya bağlı geçişler yalnızca uygun aşamada gösterilir (sunucu yine de kontrol eder).
                !(a.to === "DRAFT" && phase !== "PRE_APPLICATION") &&
                !(a.to === "ARCHIVED" && phase !== "COMPLETED"),
            ).map((a) => (
              <ConfirmDialog
                key={a.to}
                trigger={<Button variant={a.destructive ? "outline" : "default"}>{a.label}</Button>}
                title={`${a.label}?`}
                description={a.description}
                confirmLabel={a.label}
                destructive={a.destructive}
                onConfirm={() => run(() => changePublishStatusAction(eventId, a.to))}
              />
            ))}
          </div>
        </section>
        <section className="rounded-lg border bg-card p-5">
          <h3 className="font-semibold">Operasyonel aşama</h3>
          <ol className="mt-4 grid gap-1.5 sm:grid-cols-2" aria-label="Aşamalar">
            {PHASE_ORDER.map((p, i) => (
              <li
                key={p}
                aria-current={p === phase ? "step" : undefined}
                className={
                  p === phase
                    ? "flex items-center gap-2 rounded-md bg-primary px-2.5 py-1.5 text-sm font-medium text-primary-foreground"
                    : i < index
                      ? "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground line-through decoration-muted-foreground/40"
                      : "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm"
                }
              >
                <span className="w-5 text-right tabular-nums">{i + 1}</span>
                {PHASE_LABELS[p]}
              </li>
            ))}
          </ol>
          {publishStatus !== "ARCHIVED" ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {next ? (
                <ConfirmDialog
                  trigger={<Button>Sonraki aşama: {PHASE_LABELS[next]}</Button>}
                  title={`"${PHASE_LABELS[next]}" aşamasına geçilsin mi?`}
                  description="Aşama geçişleri tarih koşullarına göre denetlenir ve denetim kaydına yazılır."
                  confirmLabel="Aşamaya geç"
                  onConfirm={() => run(() => changePhaseAction(eventId, next))}
                />
              ) : null}
              {previous && isSystemAdmin ? (
                <ConfirmDialog
                  trigger={<Button variant="outline">Geri al: {PHASE_LABELS[previous]}</Button>}
                  title="Aşama geri alınsın mı?"
                  description={`Etkinlik "${PHASE_LABELS[previous]}" aşamasına döner. Bu işlem yalnızca sistem yöneticisine açıktır.`}
                  confirmLabel="Geri al"
                  destructive
                  onConfirm={() => run(() => changePhaseAction(eventId, previous))}
                />
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
      <section>
        <h3 className="mb-3 font-semibold">Son işlemler</h3>
        {audit.length === 0 ? (
          <p className="text-sm text-muted-foreground">Kayıt yok.</p>
        ) : (
          <ol className="grid gap-3 border-l pl-4">
            {audit.map((entry) => (
              <li key={entry.id} className="text-sm">
                <p>{AUDIT_LABELS[entry.action] ?? entry.action}</p>
                <p className="text-xs text-muted-foreground">
                  {entry.actorName} · {dateFormatter.format(new Date(entry.createdAt))}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
