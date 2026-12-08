"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/** Only the eye patch animates; the original dinosaur, arcade and campus stay unchanged. */
export function ArcadeArtwork({ label }: { label: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [clipPath, setClipPath] = useState("inset(100%)");
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const scale = Math.max(width / 1536, height / 1024);
      const image = container.current?.querySelector("img");
      const position = image ? getComputedStyle(image).objectPosition.split(" ").map(value => parseFloat(value) / 100) : [.5, .62];
      const left = (width - 1536 * scale) * (position[0] ?? .5) + 1167 * scale;
      const top = (height - 1024 * scale) * (position[1] ?? .62) + 740 * scale;
      const size = 32 * scale;
      setClipPath(`polygon(${left}px ${top}px, ${left + size}px ${top}px, ${left + size}px ${top + size}px, ${left}px ${top + size}px)`);
    });
    observer.observe(container.current); return () => observer.disconnect();
  }, []);
  return <div ref={container} className="absolute inset-0">
    <Image src="/images/gamejam-campus.webp" alt={label} fill sizes="100vw" preload className="camp-scene-image" />
    <Image src="/images/gamejam-arcade-eye-open.webp" alt="" aria-hidden fill sizes="100vw" loading="eager" className="camp-scene-image camp-arcade-eye" style={{ clipPath }} />
  </div>;
}
