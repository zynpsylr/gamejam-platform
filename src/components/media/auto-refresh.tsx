"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Sayfayı belirli aralıkla sunucudan tazeler (canlı duvar). Sekme gizliyken yenilemez. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
