import { Button } from "@/components/ui/button";

/** Sitede oynatılamayan (Unity, Godot…) oyun: kapak ve oyunun yayınlandığı harici sayfanın bağlantısı. Hangi siteye gidileceği açıkça yazılır. */
export function ExternalGame({ url, title, coverUrl }: { url: string; title: string; coverUrl: string | null }) {
  const host = new URL(url).hostname;
  return (
    <div className="border-4 border-foreground bg-card shadow-[6px_6px_0_0_var(--color-primary)]">
      {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
      {coverUrl ? <img src={coverUrl} alt={title + " kapak görseli"} className="aspect-video w-full border-b-4 border-foreground object-cover" /> : null}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="text-sm text-muted-foreground">Bu oyun harici bir sayfada yayınlanıyor: <span className="break-all text-foreground">{host}</span></p>
        <Button asChild><a href={url} target="_blank" rel="noopener noreferrer">Oyunun sayfasını aç</a></Button>
      </div>
    </div>
  );
}
