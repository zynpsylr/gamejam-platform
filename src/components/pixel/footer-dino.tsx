"use client";

import { useEffect, useRef, useState } from "react";
import { PixelSprite } from "./pixel-sprite";
import { DINO_RUN_A, DINO_RUN_B } from "./sprites";

export function FooterDino() {
  const strip = useRef<HTMLDivElement>(null);
  const jumping = useRef(false);
  const [jump, setJump] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.repeat || event.defaultPrevented || jumping.current || !strip.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button, a, summary, [contenteditable=true], [role=button]")) return;
      const bounds = strip.current.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      jumping.current = true; setJump(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return <div ref={strip} className="footer-dino-strip relative h-32 overflow-hidden border-b-4 border-secondary bg-stage" aria-label="Dinozor oyun alanı">
    <p className="absolute left-6 top-4 text-xs text-stage-foreground/60">Enter ↵ ile zıpla</p>
    <div aria-hidden className="absolute inset-x-0 bottom-0 h-2 bg-[repeating-linear-gradient(90deg,var(--stage-surface)_0_12px,transparent_12px_24px)]" />
    <div className="footer-walk absolute bottom-2 left-0 w-14" aria-hidden>
      <div className={jump ? "footer-dino-jump" : undefined} data-jumping={jump} onAnimationEnd={() => { jumping.current = false; setJump(false); }}>
        <PixelSprite rows={DINO_RUN_A} className="run-a w-full" />
        <PixelSprite rows={DINO_RUN_B} className="run-b absolute inset-0 w-full" />
      </div>
    </div>
  </div>;
}
