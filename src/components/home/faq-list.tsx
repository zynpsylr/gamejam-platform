"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** Etkinliğin SSS kayıtları (EventFaq), yönetim panelindeki sırayla. */
export function FaqList({ faqs }: { faqs: { id: string; question: string; answer: string }[] }) {
  return (
    <Accordion type="single" collapsible className="border-y-2 border-secondary">
      {faqs.map((faq) => (
        <AccordionItem key={faq.id} value={faq.id}>
          <AccordionTrigger className="text-lg">{faq.question}</AccordionTrigger>
          <AccordionContent className="max-w-3xl whitespace-pre-line">{faq.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
