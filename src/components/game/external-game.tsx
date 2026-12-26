import { Button } from "@/components/ui/button";

/** Sitede oynatılamayan (Unity, Godot…) oyun: küçük kapak ve yanında oyunun yayınlandığı harici sayfanın bağlantısı. Hangi siteye gidileceği açıkça yazılır. */
export function ExternalGame({ url, title, coverUrl }: { url: string; title: string; coverUrl: string | null }) {
  const host = new URL(url).hostname;
  return (
    <div className="flex max-w-3xl flex-col border-2 border-secondary bg-card sm:flex-row">
      {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası */}
      {coverUrl ? <img src={coverUrl} alt={title + " kapak görseli"} className="aspect-video w-full max-w-100 self-center object-cover sm:w-1/2" /> : null}
      <div className="flex flex-1 flex-col items-start justify-center gap-4 p-5">
        <p className="text-sm text-muted-foreground">Bu oyun harici bir sayfada yayınlanıyor: <span className="[overflow-wrap:anywhere] text-foreground">{host}</span></p>
        <Button asChild><a href={url} target="_blank" rel="noopener noreferrer">Oyunun sayfasını aç</a></Button>
      </div>
    </div>
  );
}
