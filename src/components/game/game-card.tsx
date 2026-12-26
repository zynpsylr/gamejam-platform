import Link from "next/link";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { GAMEPAD } from "@/components/pixel/sprites";

export type GameCardData = { id: string; title: string; summary: string | null; genre: string | null; engine: string | null; coverKey: string | null; technologies: string[]; team: { name: string }; event: { name: string } };

export function GameCard({ game }: { game: GameCardData }) {
  return (
    <li className="group flex flex-col border-2 border-secondary bg-card transition-transform hover:-translate-y-1">
      <Link href={"/games/" + game.id} className="flex flex-1 flex-col focus-visible:outline-2">
        <div className="flex aspect-video items-center justify-center overflow-hidden border-b-2 border-secondary bg-stage">
          {game.coverKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü görsel rotası
            <img src={`/media/games/${game.id}/${game.coverKey}`} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <PixelSprite rows={GAMEPAD} className="w-16 opacity-80" />
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <h3 className="font-display text-xl font-semibold group-hover:underline">{game.title}</h3>
          <p className="text-sm text-muted-foreground">{game.team.name} · {game.event.name}</p>
          {game.summary ? <p className="mt-1 text-sm">{game.summary}</p> : null}
          {game.genre || game.engine ? <p className="mt-auto pt-3 text-xs text-muted-foreground">{[game.genre, game.engine, game.technologies.slice(0, 3).join(", ")].filter(Boolean).join(" · ")}</p> : null}
        </div>
      </Link>
    </li>
  );
}
