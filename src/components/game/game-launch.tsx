import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Oyun sayfalarının ortak düzeni: küçük kapak, yanında kısa not ve oyunu yeni sekmede açan düğme. */
export function GameLaunch({ url, title, coverUrl, label, children }: { url: string; title: string; coverUrl: string | null; label: string; children: ReactNode }) {
  return (
    <div className="flex max-w-3xl flex-col border-2 border-secondary bg-card sm:flex-row">
      {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
      {coverUrl ? <img src={coverUrl} alt={title + " kapak görseli"} className="aspect-video w-full max-w-100 self-center object-cover sm:w-1/2" /> : null}
      <div className="flex flex-1 flex-col items-start justify-center gap-4 p-5">
        <p className="text-sm text-muted-foreground">{children}</p>
        <Button asChild><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></Button>
      </div>
    </div>
  );
}
