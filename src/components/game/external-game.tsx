import { GameLaunch } from "@/components/game/game-launch";

/** Sitede oynatılamayan (Unity, Godot…) oyun: yayınlandığı harici sayfaya bağlantı. Hangi siteye gidileceği açıkça yazılır. */
export function ExternalGame({ url, title, coverUrl }: { url: string; title: string; coverUrl: string | null }) {
  return (
    <GameLaunch url={url} title={title} coverUrl={coverUrl} label="Oyunun sayfasını aç">
      Bu oyun harici bir sayfada yayınlanıyor: <span className="[overflow-wrap:anywhere] text-foreground">{new URL(url).hostname}</span>
    </GameLaunch>
  );
}
