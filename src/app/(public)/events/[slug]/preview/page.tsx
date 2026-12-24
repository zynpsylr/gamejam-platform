import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { EventFaqSection } from "@/components/event/event-faq-section";
import { EventOverview } from "@/components/event/event-overview";
import { EventProgram } from "@/components/event/event-program";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { HomeMotion } from "@/components/home/home-motion";
import { SponsorLogos } from "@/components/home/sponsor-logos";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import { LoadingState } from "@/components/shared/states";
import { getCurrentActor } from "@/lib/authorization";
import { or404 } from "@/lib/route";
import { getDraftEventPreview } from "@/modules/events/queries";

export const metadata = { title: "Taslak ön izleme", robots: { index: false, follow: false } };

/** Taslak etkinliğin yayından sonraki görünümü. Yalnızca etkinliğin organizatörü ve sistem yöneticisi görür; diğer herkese 404. */
export default function EventPreviewPage({ params }: PageProps<"/events/[slug]/preview">) {
  return <Suspense fallback={<LoadingState label="Ön izleme hazırlanıyor…" />}><EventPreview params={params} /></Suspense>;
}

async function EventPreview({ params }: Pick<PageProps<"/events/[slug]/preview">, "params">) {
  const { slug } = await params;
  const actor = await getCurrentActor();
  if (!actor) notFound();
  const { event, program, sponsors } = await or404(getDraftEventPreview(actor, slug));
  const contact = event.settings?.contactEmail || event.settings?.contactPhone ? event.settings : null;
  return (
    <HomeMotion>
      <div role="status" className="bg-warning text-background">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 text-sm">
          <p className="flex items-center gap-2 font-semibold"><Eye size={18} aria-hidden />Ön izleme: bu etkinlik taslak, ziyaretçiler bu sayfayı göremez.</p>
          <Link href={"/admin/events/" + event.id} className="font-semibold underline">Etkinlik ayarlarına dön</Link>
        </Container>
      </div>
      <EventOverview event={event} now={new Date()} preview />
      <EventThemeScope theme={event.theme}>
        <EventProgram program={program} competition={null} />
        {sponsors.length ? <section aria-labelledby="etkinlik-sponsorlari" className="py-12"><Container><SectionHeader pixel id="etkinlik-sponsorlari" title="Sponsorlar ve destekçiler" /><SponsorLogos sponsors={sponsors} /></Container></section> : null}
      </EventThemeScope>
      <EventFaqSection theme={event.theme} faqs={event.faqs} contact={contact} />
    </HomeMotion>
  );
}
