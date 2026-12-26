import { Mail, Phone } from "lucide-react";
import { AnimatedDino } from "@/components/brand/animated-dino";
import { EventThemeScope } from "@/components/event/event-theme-scope";
import { FaqList } from "@/components/home/faq-list";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/shared/section-header";
import type { EventThemeValues } from "@/modules/events/theme";

/** Sık sorulan sorular ve iletişim: gece çalışma masası sahnesinin önünde. Soru ve iletişim yoksa çizilmez. */
export function EventFaqSection({ theme, faqs, contact = null }: { theme: EventThemeValues | null; faqs: { id: string; question: string; answer: string }[]; contact?: { contactEmail: string | null; contactPhone: string | null } | null }) {
  if (!faqs.length && !contact) return null;
  return (
    <EventThemeScope theme={theme} as="section" aria-labelledby="sss" className="night camp-faq-section">
      <Container>
        <div data-reveal className="camp-faq-heading">
          <SectionHeader pixel id="sss" title={faqs.length ? "Sıkça sorulan sorular" : "İletişim"} className="mb-4" />
          {contact ? (
            <ul className="grid gap-2 text-sm">
              {contact.contactEmail ? <li className="flex items-center gap-2"><Mail size={16} aria-hidden className="text-lamp-text" /><a className="underline" href={"mailto:" + contact.contactEmail}>{contact.contactEmail}</a></li> : null}
              {contact.contactPhone ? <li className="flex items-center gap-2"><Phone size={16} aria-hidden className="text-lamp-text" />{contact.contactPhone}</li> : null}
            </ul>
          ) : null}
        </div>
        <div className="camp-faq-layout">
          <div data-reveal><div aria-hidden className="camp-desk"><AnimatedDino className="camp-desk-dino" /></div></div>
          {faqs.length ? <div data-reveal><FaqList faqs={faqs} /></div> : null}
        </div>
      </Container>
    </EventThemeScope>
  );
}
