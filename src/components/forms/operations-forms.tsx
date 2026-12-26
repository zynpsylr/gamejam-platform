"use client";

import { withDirectUpload } from "@/lib/direct-upload";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import { BUDGET_KIND_LABELS, CONTRIBUTION_LABELS } from "@/modules/sponsors/schemas";
import { CATERING_STATUS_LABELS, MEAL_LABELS, ORG_TASK_PRIORITY_LABELS, ORG_TASK_STATUS_LABELS } from "@/modules/resources/schemas";
import { addDefaultCategoriesAction, addTransactionAction, saveCategoryAction, saveSponsorAction, voidTransactionAction } from "@/modules/sponsors/actions";
import { allocateEquipmentAction, returnEquipmentAction, saveCateringPlanAction, saveEquipmentAction, saveOrgTaskAction, setOrgTaskStatusAction, setWorkspaceAction } from "@/modules/resources/actions";

type Option = { id: string; name: string };
const opts = (o: Record<string, string>) => Object.entries(o).map(([v, l]) => <option key={v} value={v}>{l}</option>);

type SponsorValues = { id: string; name: string; tier: string | null; websiteUrl: string | null; contribution: keyof typeof CONTRIBUTION_LABELS; cashAmount: string | null; inKindDescription: string | null; isPublic: boolean; isActive: boolean; sortOrder: number; version: number };
export function SponsorForm({ eventId, sponsor, disabled }: { eventId: string; sponsor?: SponsorValues; disabled: boolean }) {
  const k = sponsor?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={sponsor ? "Sponsoru kaydet" : "Sponsor ekle"} submit={async (d) => { d.set("version", String(sponsor?.version ?? 0)); return saveSponsorAction(eventId, sponsor?.id ?? null, await withDirectUpload(d, { purpose: "image" })); }}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id={"sp-name-" + k} label="Sponsor adı"><Input id={"sp-name-" + k} name="name" required maxLength={120} defaultValue={sponsor?.name} /></FormField>
        <FormField id={"sp-tier-" + k} label="Sponsorluk düzeyi" hint="Ör. Ana sponsor, Destekçi"><Input id={"sp-tier-" + k} name="tier" maxLength={60} defaultValue={sponsor?.tier ?? ""} /></FormField>
        <FormField id={"sp-web-" + k} label="Web adresi"><Input id={"sp-web-" + k} name="websiteUrl" type="url" placeholder="https://" maxLength={300} defaultValue={sponsor?.websiteUrl ?? ""} /></FormField>
        <FormField id={"sp-kind-" + k} label="Destek türü"><select id={"sp-kind-" + k} name="contribution" className={selectClass} defaultValue={sponsor?.contribution ?? "CASH"}>{opts(CONTRIBUTION_LABELS)}</select></FormField>
        <FormField id={"sp-cash-" + k} label="Nakdi tutar (₺)"><Input id={"sp-cash-" + k} name="cashAmount" inputMode="decimal" placeholder="15.000,00" defaultValue={sponsor?.cashAmount ?? ""} /></FormField>
        <FormField id={"sp-order-" + k} label="Sıra"><Input id={"sp-order-" + k} name="sortOrder" type="number" min={0} max={1000} defaultValue={sponsor?.sortOrder ?? 100} /></FormField>
      </div>
      <FormField id={"sp-inkind-" + k} label="Ayni destek açıklaması"><Textarea id={"sp-inkind-" + k} name="inKindDescription" rows={2} maxLength={500} defaultValue={sponsor?.inKindDescription ?? ""} /></FormField>
      <FormField id={"sp-logo-" + k} label="Logo" hint="PNG, JPEG veya WebP; en fazla 5 MB. Boş bırakılırsa mevcut logo korunur."><Input id={"sp-logo-" + k} name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></FormField>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="isPublic" defaultChecked={sponsor?.isPublic ?? true} />Genel sitede göster</label>
        {sponsor ? <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={sponsor.isActive} />Etkin</label> : null}
      </div>
    </AdminForm>
  );
}

export function DefaultCategoriesButton({ eventId }: { eventId: string }) {
  return <ActionButton variant="default" action={() => addDefaultCategoriesAction(eventId)} label="Önerilen kategorileri ekle" />;
}
type CategoryValues = { id: string; name: string; kind: keyof typeof BUDGET_KIND_LABELS; plannedAmount: string; isActive: boolean; sortOrder: number; version: number };
export function CategoryForm({ eventId, category, disabled }: { eventId: string; category?: CategoryValues; disabled: boolean }) {
  const k = category?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={category ? "Kaydet" : "Kategori ekle"} submit={(d) => saveCategoryAction(eventId, category?.id ?? null, { name: d.get("name"), kind: d.get("kind"), plannedAmount: d.get("planned"), sortOrder: d.get("sortOrder"), isActive: category ? d.get("isActive") === "on" : true, version: category?.version ?? 0 })}>
      <div className="grid gap-3 md:grid-cols-4">
        <FormField id={"cat-name-" + k} label="Kategori"><Input id={"cat-name-" + k} name="name" required maxLength={80} defaultValue={category?.name} /></FormField>
        <FormField id={"cat-kind-" + k} label="Tür"><select id={"cat-kind-" + k} name="kind" className={selectClass} defaultValue={category?.kind ?? "EXPENSE"}>{opts(BUDGET_KIND_LABELS)}</select></FormField>
        <FormField id={"cat-plan-" + k} label="Planlanan (₺)"><Input id={"cat-plan-" + k} name="planned" inputMode="decimal" defaultValue={category?.plannedAmount ?? "0"} /></FormField>
        <FormField id={"cat-order-" + k} label="Sıra"><Input id={"cat-order-" + k} name="sortOrder" type="number" min={0} max={1000} defaultValue={category?.sortOrder ?? 100} /></FormField>
      </div>
      {category ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={category.isActive} />Etkin</label> : null}
    </AdminForm>
  );
}

export function TransactionForm({ eventId, categories, sponsors, today, disabled }: { eventId: string; categories: (Option & { kind: string })[]; sponsors: Option[]; today: string; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled || !categories.length} label="Kaydı ekle" submit={(d) => addTransactionAction(eventId, { categoryId: d.get("categoryId"), sponsorId: d.get("sponsorId"), amount: d.get("amount"), occurredAt: d.get("occurredAt"), description: d.get("description"), reference: d.get("reference") })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id="tx-category" label="Kategori"><select id="tx-category" name="categoryId" required className={selectClass} defaultValue=""><option value="" disabled>Seçin</option>{categories.map((c) => <option key={c.id} value={c.id}>{BUDGET_KIND_LABELS[c.kind as keyof typeof BUDGET_KIND_LABELS]} · {c.name}</option>)}</select></FormField>
        <FormField id="tx-amount" label="Tutar (₺)"><Input id="tx-amount" name="amount" required inputMode="decimal" placeholder="1.250,00" /></FormField>
        <FormField id="tx-date" label="Tarih"><Input id="tx-date" name="occurredAt" type="date" required defaultValue={today} /></FormField>
        <FormField id="tx-desc" label="Açıklama"><Input id="tx-desc" name="description" required minLength={3} maxLength={300} /></FormField>
        <FormField id="tx-ref" label="Belge/fatura no"><Input id="tx-ref" name="reference" maxLength={100} /></FormField>
        <FormField id="tx-sponsor" label="Sponsor (gelir için)"><select id="tx-sponsor" name="sponsorId" className={selectClass} defaultValue=""><option value="">—</option>{sponsors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></FormField>
      </div>
    </AdminForm>
  );
}
export function VoidTransactionForm({ eventId, transactionId }: { eventId: string; transactionId: string }) {
  return (
    <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">İptal et</summary>
      <div className="mt-2"><AdminForm label="Kaydı iptal et" submit={(d) => voidTransactionAction(eventId, transactionId, { reason: d.get("reason") })}>
        <FormField id={"void-" + transactionId} label="Gerekçe"><Input id={"void-" + transactionId} name="reason" required minLength={5} maxLength={300} /></FormField>
      </AdminForm></div>
    </details>
  );
}

type EquipmentValues = { id: string; name: string; category: string; serialNumber: string | null; quantity: number; notes: string | null; isActive: boolean; version: number };
export function EquipmentForm({ equipment }: { equipment?: EquipmentValues }) {
  const k = equipment?.id ?? "new";
  return (
    <AdminForm label={equipment ? "Kaydet" : "Ekipman ekle"} submit={(d) => saveEquipmentAction(equipment?.id ?? null, { name: d.get("name"), category: d.get("category"), serialNumber: d.get("serial"), quantity: d.get("quantity"), notes: d.get("notes"), isActive: equipment ? d.get("isActive") === "on" : true, version: equipment?.version ?? 0 })}>
      <div className="grid gap-3 md:grid-cols-4">
        <FormField id={"eq-name-" + k} label="Ekipman"><Input id={"eq-name-" + k} name="name" required maxLength={120} defaultValue={equipment?.name} /></FormField>
        <FormField id={"eq-cat-" + k} label="Kategori"><Input id={"eq-cat-" + k} name="category" required maxLength={60} defaultValue={equipment?.category} placeholder="Donanım, mobilya…" /></FormField>
        <FormField id={"eq-serial-" + k} label="Seri/demirbaş no"><Input id={"eq-serial-" + k} name="serial" maxLength={80} defaultValue={equipment?.serialNumber ?? ""} /></FormField>
        <FormField id={"eq-qty-" + k} label="Toplam adet"><Input id={"eq-qty-" + k} name="quantity" type="number" min={0} max={10000} required defaultValue={equipment?.quantity ?? 1} /></FormField>
      </div>
      <FormField id={"eq-notes-" + k} label="Not"><Input id={"eq-notes-" + k} name="notes" maxLength={500} defaultValue={equipment?.notes ?? ""} /></FormField>
      {equipment ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={equipment.isActive} />Kullanımda</label> : null}
    </AdminForm>
  );
}

export function AllocationForm({ eventId, equipment, teams, people, disabled }: { eventId: string; equipment: (Option & { available: number })[]; teams: Option[]; people: Option[]; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled || !equipment.length} label="Tahsis et" submit={(d) => allocateEquipmentAction(eventId, { equipmentId: d.get("equipmentId"), teamId: d.get("teamId"), holderId: d.get("holderId"), quantity: d.get("quantity"), dueAt: d.get("dueAt"), note: d.get("note") })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id="al-eq" label="Ekipman"><select id="al-eq" name="equipmentId" required className={selectClass} defaultValue=""><option value="" disabled>Seçin</option>{equipment.map((e) => <option key={e.id} value={e.id} disabled={e.available < 1}>{e.name} ({e.available} müsait)</option>)}</select></FormField>
        <FormField id="al-qty" label="Adet"><Input id="al-qty" name="quantity" type="number" min={1} max={10000} required defaultValue={1} /></FormField>
        <FormField id="al-due" label="İade tarihi"><Input id="al-due" name="dueAt" type="datetime-local" /></FormField>
        <FormField id="al-team" label="Takım"><select id="al-team" name="teamId" className={selectClass} defaultValue=""><option value="">—</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></FormField>
        <FormField id="al-holder" label="veya kişi"><select id="al-holder" name="holderId" className={selectClass} defaultValue=""><option value="">—</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField>
        <FormField id="al-note" label="Not"><Input id="al-note" name="note" maxLength={300} /></FormField>
      </div>
    </AdminForm>
  );
}
export function ReturnButton({ eventId, allocationId }: { eventId: string; allocationId: string }) {
  return <ActionButton action={() => returnEquipmentAction(eventId, allocationId)} label="İade al" />;
}

export function WorkspaceForm({ eventId, team, disabled }: { eventId: string; team: { id: string; name: string; workspace: { location: string; notes: string | null } | null }; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Kaydet" submit={(d) => setWorkspaceAction(eventId, { teamId: team.id, location: d.get("location"), notes: d.get("notes") })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id={"ws-loc-" + team.id} label={team.name + " · çalışma alanı"}><Input id={"ws-loc-" + team.id} name="location" required minLength={2} maxLength={120} defaultValue={team.workspace?.location ?? ""} placeholder="B blok, Lab 2, masa 4" /></FormField>
        <FormField id={"ws-notes-" + team.id} label="Not"><Input id={"ws-notes-" + team.id} name="notes" maxLength={300} defaultValue={team.workspace?.notes ?? ""} /></FormField>
      </div>
    </AdminForm>
  );
}

type CateringValues = { id: string; meal: keyof typeof MEAL_LABELS; servesAt: string; menu: string; headcount: number; vendor: string | null; estimatedCost: string | null; notes: string | null; status: keyof typeof CATERING_STATUS_LABELS; version: number };
export function CateringForm({ eventId, plan, suggestedHeadcount, disabled }: { eventId: string; plan?: CateringValues; suggestedHeadcount: number; disabled: boolean }) {
  const k = plan?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={plan ? "Planı kaydet" : "İkram planı ekle"} submit={(d) => saveCateringPlanAction(eventId, plan?.id ?? null, { meal: d.get("meal"), servesAt: d.get("servesAt"), menu: d.get("menu"), headcount: d.get("headcount"), vendor: d.get("vendor"), estimatedCost: d.get("cost"), notes: d.get("notes"), status: d.get("status") ?? "PLANNED", version: plan?.version ?? 0 })}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id={"ct-meal-" + k} label="Öğün"><select id={"ct-meal-" + k} name="meal" className={selectClass} defaultValue={plan?.meal ?? "LUNCH"}>{opts(MEAL_LABELS)}</select></FormField>
        <FormField id={"ct-at-" + k} label="Zaman"><Input id={"ct-at-" + k} name="servesAt" type="datetime-local" required defaultValue={plan?.servesAt} /></FormField>
        <FormField id={"ct-count-" + k} label="Kişi sayısı" hint={`Etkinlik ekibi ve katılımcılar: ${suggestedHeadcount}`}><Input id={"ct-count-" + k} name="headcount" type="number" min={1} max={5000} required defaultValue={plan?.headcount ?? suggestedHeadcount} /></FormField>
        <FormField id={"ct-vendor-" + k} label="Tedarikçi"><Input id={"ct-vendor-" + k} name="vendor" maxLength={120} defaultValue={plan?.vendor ?? ""} /></FormField>
        <FormField id={"ct-cost-" + k} label="Tahmini maliyet (₺)"><Input id={"ct-cost-" + k} name="cost" inputMode="decimal" defaultValue={plan?.estimatedCost ?? ""} /></FormField>
        {plan ? <FormField id={"ct-status-" + k} label="Durum"><select id={"ct-status-" + k} name="status" className={selectClass} defaultValue={plan.status}>{opts(CATERING_STATUS_LABELS)}</select></FormField> : null}
      </div>
      <FormField id={"ct-menu-" + k} label="Menü"><Textarea id={"ct-menu-" + k} name="menu" rows={2} required maxLength={500} defaultValue={plan?.menu} /></FormField>
      <FormField id={"ct-notes-" + k} label="Not (alerjen, vejetaryen seçenek vb.)"><Input id={"ct-notes-" + k} name="notes" maxLength={500} defaultValue={plan?.notes ?? ""} /></FormField>
    </AdminForm>
  );
}

type TaskValues = { id: string; title: string; description: string | null; assigneeId: string | null; dueAt: string; priority: keyof typeof ORG_TASK_PRIORITY_LABELS; version: number };
export function OrgTaskForm({ eventId, task, organizers, disabled }: { eventId: string; task?: TaskValues; organizers: Option[]; disabled: boolean }) {
  const k = task?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={task ? "Görevi kaydet" : "Görev ekle"} submit={(d) => saveOrgTaskAction(eventId, task?.id ?? null, { title: d.get("title"), description: d.get("description"), assigneeId: d.get("assigneeId"), dueAt: d.get("dueAt"), priority: d.get("priority"), version: task?.version ?? 0 })}>
      <div className="grid gap-3 md:grid-cols-4">
        <FormField id={"ot-title-" + k} label="Görev"><Input id={"ot-title-" + k} name="title" required minLength={3} maxLength={150} defaultValue={task?.title} /></FormField>
        <FormField id={"ot-assignee-" + k} label="Sorumlu"><select id={"ot-assignee-" + k} name="assigneeId" className={selectClass} defaultValue={task?.assigneeId ?? ""}><option value="">Atanmadı</option>{organizers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></FormField>
        <FormField id={"ot-due-" + k} label="Son tarih"><Input id={"ot-due-" + k} name="dueAt" type="datetime-local" defaultValue={task?.dueAt ?? ""} /></FormField>
        <FormField id={"ot-priority-" + k} label="Öncelik"><select id={"ot-priority-" + k} name="priority" className={selectClass} defaultValue={task?.priority ?? "NORMAL"}>{opts(ORG_TASK_PRIORITY_LABELS)}</select></FormField>
      </div>
      <FormField id={"ot-desc-" + k} label="Açıklama"><Textarea id={"ot-desc-" + k} name="description" rows={2} maxLength={2000} defaultValue={task?.description ?? ""} /></FormField>
    </AdminForm>
  );
}
export function OrgTaskStatusButtons({ eventId, taskId, status, version, disabled }: { eventId: string; taskId: string; status: keyof typeof ORG_TASK_STATUS_LABELS; version: number; disabled: boolean }) {
  const next = (["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const).filter((s) => s !== status);
  return <span className="flex flex-wrap gap-2">{next.map((s) => <ActionButton key={s} disabled={disabled} action={() => setOrgTaskStatusAction(eventId, taskId, { status: s, version })} label={ORG_TASK_STATUS_LABELS[s]} />)}</span>;
}
