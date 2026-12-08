"use client";

import { Accordion as AccordionPrimitive } from "radix-ui";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { DINO_IDLE } from "@/components/pixel/sprites";

/**
 * SSS: oyunlardaki diyalog kutusu gibi. Soru seçilince imleç (▶) yanıp söner, cevap kutunun içinde açılır.
 * Veriler etkinliğin EventFaq kayıtlarından, yönetim panelindeki sırayla gelir.
 */
export function FaqList({ faqs, showMascot = true }: { faqs: { id: string; question: string; answer: string }[]; showMascot?: boolean }) {
  return (
    <div className={showMascot ? "grid gap-8 lg:grid-cols-[14rem_1fr]" : "grid gap-8"}>
      {showMascot ? <div aria-hidden className="hidden flex-col items-center lg:flex">
        <div className="relative mb-4 border-2 border-secondary bg-surface px-4 py-3 font-display text-sm shadow-pixel-sm">
          Sorun mu var? Buradan seç!
          <span className="absolute -bottom-2 left-1/2 size-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-secondary bg-surface" />
        </div>
        <span className="text-mascot">
          <PixelSprite rows={DINO_IDLE} palette={{ w: "fill-current", k: "fill-background", a: "fill-accent" }} className="dino-idle mascot-on-page w-32" />
        </span>
      </div> : null}
      <AccordionPrimitive.Root type="single" collapsible className="grid gap-4">
        {faqs.map((faq) => (
          <AccordionPrimitive.Item
            key={faq.id}
            value={faq.id}
            className="border-2 border-secondary bg-surface shadow-pixel-sm transition-shadow data-[state=open]:shadow-pixel"
          >
            <AccordionPrimitive.Header className="flex">
              <AccordionPrimitive.Trigger className="group flex flex-1 cursor-pointer items-center gap-4 px-5 py-4 text-left text-lg font-semibold transition-colors hover:text-link">
                <span aria-hidden className="w-4 shrink-0 font-display text-primary opacity-0 transition-opacity group-hover:opacity-100 group-data-[state=open]:blink group-data-[state=open]:opacity-100">
                  ▶
                </span>
                <span className="flex-1">{faq.question}</span>
                <span aria-hidden className="relative grid size-7 shrink-0 place-items-center bg-secondary text-secondary-foreground">
                  <span className="absolute h-0.5 w-3.5 bg-current" />
                  <span className="absolute h-3.5 w-0.5 bg-current group-data-[state=open]:hidden" />
                </span>
              </AccordionPrimitive.Trigger>
            </AccordionPrimitive.Header>
            <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
              <p className="border-t-2 border-dashed border-secondary/60 px-5 py-4 pl-14 whitespace-pre-line text-muted-foreground">{faq.answer}</p>
            </AccordionPrimitive.Content>
          </AccordionPrimitive.Item>
        ))}
      </AccordionPrimitive.Root>
    </div>
  );
}
