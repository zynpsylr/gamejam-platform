"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Progressive enhancement: without JavaScript every section stays readable. */
export function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 1024px)");
    const sections = el.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) { entry.target.classList.add("is-revealed"); observer.unobserve(entry.target); }
      }
    }, { threshold: 0.08 });
    if (!reducedMotion.matches) {
      sections.forEach(section => {
        if (section.getBoundingClientRect().top > window.innerHeight) { section.classList.add("reveal-ready"); observer.observe(section); }
      });
    }
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const distance = !reducedMotion.matches && desktop.matches ? Math.min(window.scrollY * 0.12, 72) : 0;
        el.style.setProperty("--scene-shift", `${distance}px`);
      });
    };
    const onPreferenceChange = () => {
      if (reducedMotion.matches) sections.forEach(section => section.classList.add("is-revealed"));
      update();
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    reducedMotion.addEventListener("change", onPreferenceChange);
    desktop.addEventListener("change", update);
    return () => {
      observer.disconnect(); cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      reducedMotion.removeEventListener("change", onPreferenceChange);
      desktop.removeEventListener("change", update);
    };
  }, []);
  return <div ref={root} className="camp-home">{children}</div>;
}
