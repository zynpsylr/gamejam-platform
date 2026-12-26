import type { Metadata } from "next";
import Link from "next/link";
import {
  EventDatesForm,
  EventScheduleForm,
  EventFaqManager,
  EventGeneralForm,
  EventSettingsForm,
  EventStatusPanel,
  EventTeamManager,
  EventThemeForm,
} from "@/components/forms/event-forms";
import { PageHeader } from "@/components/shared/page-header";
import { PhaseBadge, PublishStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resolveHomeSections } from "@/config/home-sections";
import { DEFAULT_EVENT_THEME } from "@/config/event-theme";
import { EVENT_STAFF_ROLES, ORGANIZER_ASSIGNABLE_ROLES } from "@/config/roles";
import { isSystemAdmin, requireActor } from "@/lib/authorization";
import { or404, uuidParamOr404 } from "@/lib/route";
import { getManageableEvent, listRecentEventAudit, getArchiveReadiness } from "@/modules/events/queries";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { EVENT_SCHEDULE_FIELDS, type EventScheduleInput } from "@/modules/events/schemas";

export const metadata: Metadata = { title: "Etkinlik yönetimi" };

export default async function EventDetailPage({ params }: PageProps<"/admin/events/[id]">) {
  const actor = await requireActor();
  const id = uuidParamOr404((await params).id);
  const event = await or404(getManageableEvent(actor, id));
  const audit = await listRecentEventAudit(actor, id);
  const readiness = event.publishStatus === "PUBLISHED" && event.phase === "COMPLETED" ? await getArchiveReadiness(actor, id) : null;
  const admin = isSystemAdmin(actor);
  const readOnly = event.publishStatus === "ARCHIVED";

  return (
    <>
      <PageHeader
        title={event.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{event.year}</span>
            <PublishStatusBadge status={event.publishStatus} />
            <PhaseBadge phase={event.phase} />
            {event.copiedFrom ? (
              <span className="text-xs">
                Ayarlar{" "}
                <Link href={`/admin/events/${event.copiedFrom.id}`} className="underline">
                  {event.copiedFrom.name} ({event.copiedFrom.year})
                </Link>{" "}
                etkinliğinden kopyalandı
              </span>
            ) : null}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-3">
          {event.publishStatus === "DRAFT" ? <Button asChild><Link href={`/events/${event.slug}/preview`}>Sayfayı ön izle</Link></Button> : <Button asChild variant="outline"><Link href={`/events/${event.slug}`}>Herkese açık sayfa</Link></Button>}
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/applications`}>Başvurular ve form ayarları</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/trainings`}>Eğitim programı</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/attendance`}>Yoklama raporu</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/payments`}>Eğitmen hakedişleri</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/teams`}>Takımlar ve yaratıcı girdiler</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/competition`}>Yarışma</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/games`}>Oyunlar</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/jury`}>Jüri ve sonuçlar</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/announcements`}>Duyurular</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/media`}>Medya</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/certificates`}>Sertifikalar</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/sponsors`}>Sponsor ve bütçe</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/resources`}>Kaynaklar ve ikram</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/tasks`}>Organizasyon görevleri</Link></Button>
          <Button asChild variant="outline"><Link href={`/admin/events/${event.id}/reports`}>Raporlar</Link></Button>
          {
          admin ? (
            <Button asChild variant="outline">
              <Link href={`/admin/events/new?copyFrom=${event.id}`}>Ayarları kopyalayarak yeni etkinlik</Link>
            </Button>
          ) : null}
          </div>
        }
      />
      {readOnly ? (
        <Alert tone="warning" className="mb-4">
          Bu etkinlik arşivlenmiş. Geçmiş kayıtları korumak için düzenleme kapalı.
        </Alert>
      ) : null}
      <Tabs defaultValue="status">
        <TabsList>
          <TabsTrigger value="status">Durum</TabsTrigger>
          <TabsTrigger value="general">Genel bilgiler</TabsTrigger>
          <TabsTrigger value="dates">Tarihler</TabsTrigger>
          <TabsTrigger value="schedule">Kamp takvimi</TabsTrigger>
          <TabsTrigger value="settings">Kontenjan ve iletişim</TabsTrigger>
          <TabsTrigger value="theme">Görsel tema</TabsTrigger>
          <TabsTrigger value="faq">SSS</TabsTrigger>
          <TabsTrigger value="team">Ekip</TabsTrigger>
        </TabsList>
        <TabsContent value="status">
          {readiness ? (
            <section aria-labelledby="arsiv-hazirlik" className="mb-6 border bg-card p-5">
              <h2 id="arsiv-hazirlik" className="font-semibold">Arşivlemeye hazırlık</h2>
              <p className="mt-1 text-sm text-muted-foreground">Arşivlenen etkinlik salt okunur olur; genel sitede teması, oyunları, sonuçları ve galerisiyle kalır. Kırmızı maddeler tamamlanmadan arşivlenemez.</p>
              <ul className="mt-3 grid gap-1 text-sm">
                {readiness.map((c) => (
                  <li key={c.key} className="flex items-center gap-2">
                    <span aria-hidden>{c.count === 0 ? "✓" : c.blocking ? "✕" : "!"}</span>
                    {c.count === 0 ? <span className="text-muted-foreground">{c.label}: yok</span> : <Link href={c.href} className={"underline " + (c.blocking ? "text-error" : "")}>{c.label}{c.count > 1 || c.key !== "certificates" && c.key !== "budget" && c.key !== "results" ? `: ${c.count}` : ""}</Link>}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <EventStatusPanel
            eventId={event.id}
            publishStatus={event.publishStatus}
            phase={event.phase}
            isSystemAdmin={admin}
            audit={audit.map((a) => ({ id: a.id, action: a.action, actorName: a.actor?.name ?? "Sistem", createdAt: a.createdAt.toISOString() }))}
          />
        </TabsContent>
        <TabsContent value="general">
          <EventGeneralForm
            eventId={event.id}
            disabled={readOnly}
            defaultValues={{
              name: event.name,
              year: event.year,
              slug: event.slug,
              summary: event.summary ?? "",
              description: event.description ?? "",
              location: event.location ?? "",
            }}
          />
        </TabsContent>
        <TabsContent value="dates">
          <EventDatesForm
            eventId={event.id}
            disabled={readOnly}
            defaultValues={{
              applicationOpensAt: toLocalDateTimeInput(event.applicationOpensAt),
              applicationClosesAt: toLocalDateTimeInput(event.applicationClosesAt),
              startsAt: toLocalDateTimeInput(event.startsAt),
              endsAt: toLocalDateTimeInput(event.endsAt),
            }}
          />
        </TabsContent>
        <TabsContent value="schedule">
          <EventScheduleForm
            eventId={event.id}
            disabled={readOnly}
            defaultValues={Object.fromEntries(EVENT_SCHEDULE_FIELDS.map(([key]) => [key, toLocalDateTimeInput(event[key])])) as EventScheduleInput}
          />
        </TabsContent>
        <TabsContent value="settings">
          <EventSettingsForm
            eventId={event.id}
            disabled={readOnly}
            defaultValues={{
              programmerQuota: event.settings?.programmerQuota ?? 0,
              designerQuota: event.settings?.designerQuota ?? 0,
              contactEmail: event.settings?.contactEmail ?? "",
              contactPhone: event.settings?.contactPhone ?? "",
              minAttendanceRate: event.settings?.minAttendanceRate ?? 70,
              lateThresholdMinutes: event.settings?.lateThresholdMinutes ?? 15,
              mediaQuotaMb: event.settings?.mediaQuotaMb ?? 2048,
            }}
          />
        </TabsContent>
        <TabsContent value="theme">
          <EventThemeForm
            eventId={event.id}
            disabled={readOnly}
            defaultValues={{
              primaryColor: event.theme?.primaryColor ?? DEFAULT_EVENT_THEME.primaryColor,
              secondaryColor: event.theme?.secondaryColor ?? DEFAULT_EVENT_THEME.secondaryColor,
              accentColor: event.theme?.accentColor ?? DEFAULT_EVENT_THEME.accentColor,
              backgroundColor: event.theme?.backgroundColor ?? DEFAULT_EVENT_THEME.backgroundColor,
              surfaceColor: event.theme?.surfaceColor ?? DEFAULT_EVENT_THEME.surfaceColor,
              textColor: event.theme?.textColor ?? DEFAULT_EVENT_THEME.textColor,
              displayFont: event.theme?.displayFont ?? DEFAULT_EVENT_THEME.displayFont,
              mascotImageUrl: event.theme?.mascotImageUrl ?? "",
              logoUrl: event.theme?.logoUrl ?? "",
              coverImageUrl: event.theme?.coverImageUrl ?? "",
              homeSections: resolveHomeSections(event.theme?.homeSections),
            }}
          />
        </TabsContent>
        <TabsContent value="faq">
          <EventFaqManager
            eventId={event.id}
            disabled={readOnly}
            faqs={event.faqs.map(({ id: faqId, question, answer, sortOrder }) => ({ id: faqId, question, answer, sortOrder }))}
          />
        </TabsContent>
        <TabsContent value="team">
          <EventTeamManager
            eventId={event.id}
            disabled={readOnly}
            assignableRoles={admin ? [...EVENT_STAFF_ROLES] : [...ORGANIZER_ASSIGNABLE_ROLES]}
            canRemoveOrganizers={admin}
            members={event.memberships.map((m) => ({
              id: m.id,
              role: m.role,
              name: m.user.name,
              email: m.user.email,
              isActive: m.user.isActive,
              isPublic: m.isPublic,
            }))}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}
