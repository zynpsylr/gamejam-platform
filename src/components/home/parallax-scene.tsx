"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Hero sahnesi için hafif paralaks: kaydırma ve (yalnızca fare olan cihazlarda) imleç konumu
 * CSS değişkenlerine yazılır (--scroll, --mx, --my); katmanlar bu değişkenlerle farklı hızlarda kayar.
 * requestAnimationFrame ile kısılır, sahne görünür değilken çalışmaz, "hareketi azalt" tercihinde tamamen kapalıdır.
 */
export function ParallaxScene({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let visible = true;
    let mx = 0;
    let my = 0;

    const apply = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--scroll", String(Math.max(0, -rect.top)));
      el.style.setProperty("--mx", mx.toFixed(3));
      el.style.setProperty("--my", my.toFixed(3));
    };
    const schedule = () => {
      if (visible && !frame) frame = requestAnimationFrame(apply);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
      schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    });
    observer.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pointermove", onPointer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
