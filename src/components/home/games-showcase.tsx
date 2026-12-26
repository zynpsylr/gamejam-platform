import Link from "next/link";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { GameCard, type GameCardData } from "@/components/game/game-card";
import { GAMEPAD } from "@/components/pixel/sprites";

/**
 * Oyun vitrini. Geçmiş etkinliklerin yayın onaylı son üç oyunu gösterilir; yoksa sahte kart yerine
 * bir arcade kabini, vitrinin ne zaman ve neyle dolacağını anlatır.
 */
export function GamesShowcase({ games }: { games: GameCardData[] }) {
  if (games.length) {
    return (
      <div className="text-foreground">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{games.map((g) => <GameCard key={g.id} game={g} />)}</ul>
        <Link href="/games" className="mt-8 inline-block font-display text-lg text-stage-foreground underline">Arşivdeki tüm oyunlar</Link>
      </div>
    );
  }
  return (
    <div className="grid items-center gap-12 md:grid-cols-[auto_1fr]">
      <ArcadeCabinet />
      <div className="max-w-xl">
        <p className="font-display text-sm text-lamp-text">Oyun vitrini</p>
        <h3 className="mt-2 font-display text-3xl font-semibold text-stage-foreground sm:text-4xl">Oyunlar Game Jam&apos;den sonra burada</h3>
        <p className="mt-4 text-lg text-stage-foreground/80">
          Takımların Game Jam&apos;de geliştirdiği oyunlar, jüri değerlendirmesi tamamlanıp yayınlanması onaylandığında bu vitrinde
          oynanabilir olarak yer alacak.
        </p>
        <ul className="mt-6 grid gap-3 text-stage-foreground/85 sm:grid-cols-2">
          {["Tarayıcıda oynanabilir sürümler", "Takım ve geliştirici bilgileri", "Ekran görüntüleri ve tanıtım", "Ödül alan oyunlar"].map((item) => (
            <li key={item} className="flex items-center gap-3">
              <span aria-hidden className="size-2.5 shrink-0 bg-primary" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Piksel arcade kabini: ekranında "oyun yükleniyor" yazısı ve ilerleme çubuğu yanıp söner. */
function ArcadeCabinet() {
  return (
    <div aria-hidden className="relative mx-auto w-56 sm:w-64">
      <svg viewBox="0 0 64 96" className="pixelated block w-full">
        {/* gövde */}
        <rect x={6} y={0} width={52} height={96} className="fill-secondary" />
        <rect x={6} y={0} width={4} height={96} className="fill-stage-foreground/20" />
        <rect x={54} y={0} width={4} height={96} className="fill-stage/40" />
        {/* üst tabela */}
        <rect x={10} y={4} width={44} height={10} className="fill-stage" />
        <rect x={12} y={6} width={40} height={6} className="fill-accent" />
        {/* ekran çerçevesi */}
        <rect x={10} y={18} width={44} height={34} className="fill-stage" />
        <rect x={13} y={21} width={38} height={28} className="fill-stage-surface" />
        {/* kontrol paneli */}
        <rect x={4} y={56} width={56} height={10} className="fill-primary" />
        <rect x={4} y={56} width={56} height={2} className="fill-stage-foreground/40" />
        <rect x={14} y={52} width={2} height={5} className="fill-stage-foreground" />
        <rect x={12} y={50} width={6} height={3} className="fill-accent" />
        <rect x={36} y={59} width={4} height={3} className="fill-accent" />
        <rect x={44} y={59} width={4} height={3} className="fill-stage-foreground" />
        {/* alt kapak */}
        <rect x={20} y={72} width={24} height={16} className="fill-stage/50" />
        <rect x={30} y={76} width={4} height={6} className="fill-accent" />
      </svg>
      {/* ekran içeriği: HTML ile, piksel font */}
      <div className="absolute top-[22.5%] left-[21%] flex h-[28%] w-[58%] flex-col items-center justify-center gap-2 text-center">
        <PixelSprite rows={GAMEPAD} className="float-a w-1/3" />
        <span className="blink font-display text-[0.6rem] leading-tight text-stage-foreground sm:text-xs">YAKINDA</span>
        <span className="flex w-3/4 gap-0.5">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="load-seg h-1.5 flex-1 bg-accent" style={{ animationDelay: `${i * 150}ms` }} />
          ))}
        </span>
      </div>
    </div>
  );
}
