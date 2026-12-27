"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatedDino } from "@/components/brand/animated-dino";
import { PixelSprite, type SpritePalette } from "@/components/pixel/pixel-sprite";
import { CACTUS_SMALL, CACTUS_TALL, CACTUS_TWIN } from "@/components/pixel/sprites";
import { cn } from "@/utils/cn";
import { DINO, IDLE_GAME, OBSTACLES, jump, scoreOf, startGame, step, type ObstacleKind, type RunnerGame } from "@/utils/dino-runner";

const SPRITES: Record<ObstacleKind, readonly string[]> = { small: CACTUS_SMALL, tall: CACTUS_TALL, twin: CACTUS_TWIN };
const CACTUS_PALETTE: SpritePalette = { k: "fill-lamp-ink", l: "fill-lamp" };
/** Çarpınca hâlâ basılan tuş oyunu hemen yeniden başlatmasın. */
const RESTART_DELAY = 400;

const HINTS = {
  idle: { key: "Oynamak için boşluk tuşuna bas", touch: "Oynamak için dokun" },
  paused: { key: "Devam etmek için boşluk tuşuna bas", touch: "Devam etmek için dokun" },
  over: { key: "Tekrar için boşluk tuşuna bas", touch: "Tekrar için dokun" },
};

/** Altbilgideki devre yolu şeridinde oynanan koşu oyunu. Kendiliğinden başlamaz; tuş, tıklama veya dokunma bekler. */
export function DinoRunner() {
  const strip = useRef<HTMLButtonElement>(null);
  const current = useRef<RunnerGame>(IDLE_GAME);
  const endedAt = useRef(0);
  const [game, setGame] = useState<RunnerGame>(IDLE_GAME);

  const update = useCallback((next: RunnerGame) => {
    if (next.status === "over" && current.current.status !== "over") endedAt.current = performance.now();
    current.current = next;
    setGame(next);
  }, []);

  const act = useCallback(() => {
    const now = current.current;
    if (now.status === "playing") update(jump(now));
    else if (now.status === "paused") update({ ...now, status: "playing" });
    else if (now.status === "idle" || performance.now() - endedAt.current > RESTART_DELAY) update(startGame());
  }, [update]);

  const { status } = game;
  useEffect(() => {
    if (status !== "playing") return;
    let last: number | undefined;
    let frame = requestAnimationFrame(function tick(time) {
      const width = strip.current?.clientWidth ?? 0;
      update(step(current.current, last === undefined ? 0 : (time - last) / 1000, width));
      last = time;
      if (current.current.status === "playing") frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [status, update]);

  useEffect(() => {
    const element = strip.current;
    if (!element) return;
    let visible = false;
    const pause = () => {
      if (current.current.status === "playing") update({ ...current.current, status: "paused" });
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.9;
      if (!visible) pause();
    }, { threshold: 0.9 });
    observer.observe(element);

    // Boşluk yalnızca şerit görünürken ve odak başka bir öğede değilken oyuna gider; formlar ve sayfa kaydırma etkilenmez.
    const forGame = (event: KeyboardEvent) =>
      (event.code === "Space" || (event.code === "ArrowUp" && current.current.status === "playing")) &&
      !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
      visible && (event.target === document.body || event.target === element);
    const onKeyDown = (event: KeyboardEvent) => {
      if (!forGame(event)) return;
      event.preventDefault();
      if (!event.repeat || current.current.status === "playing") act();
    };
    // Odaktaki düğmede boşluk bırakılınca tarayıcının ayrıca tıklama üretmesini önler.
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" && event.target === element) event.preventDefault();
    };
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [act, update]);

  const score = scoreOf(game);
  const hint = status === "playing" ? null : HINTS[status];

  return (
    <>
      <button
        ref={strip}
        type="button"
        data-status={status}
        aria-label="Dinozor oyunu: boşluk tuşuyla ya da dokunarak zıpla, engellerden kaç"
        className="camp-path block w-full touch-manipulation select-none focus-visible:-outline-offset-4"
        style={{ "--run": `${-game.distance}px` } as React.CSSProperties}
        // Oyun sırasında basıldığı anda zıplar; başlatma tıklamayla olur, böylece şeritten sayfa kaydırmak oyunu açmaz.
        onPointerDown={(event) => { if (event.button === 0 && status === "playing") act(); }}
        onClick={(event) => { if (current.current.status !== "playing" || event.detail === 0) act(); }}
      >
        <span className="absolute bottom-2" style={{ left: DINO.left, transform: `translateY(${-game.y}px)` }}>
          <AnimatedDino facing="right" className={cn("w-20", status === "playing" && game.y === 0 && "dino-run", status === "over" && "dino-crash")} />
        </span>
        {game.obstacles.map((obstacle) => (
          <span key={obstacle.id} data-obstacle className="absolute bottom-2 left-0" style={{ width: OBSTACLES[obstacle.kind].width, transform: `translateX(${obstacle.x}px)` }}>
            <PixelSprite rows={SPRITES[obstacle.kind]} palette={CACTUS_PALETTE} />
          </span>
        ))}
        {status !== "idle" ? (
          <span data-score className="absolute top-2 right-4 bg-lamp-ink px-2 font-display text-2xl leading-8 text-lamp tabular-nums">{String(score).padStart(5, "0")}</span>
        ) : null}
        {hint ? (
          <span className="absolute bottom-4 left-[calc(50%+3rem)] w-max max-w-[calc(100%-8.5rem)] -translate-x-1/2 bg-lamp-ink px-3 py-1.5 text-sm font-semibold text-mascot sm:bottom-10 sm:left-1/2">
            {status === "over" ? "Oyun bitti. " : null}
            <span className="pointer-coarse:hidden">{hint.key}</span>
            <span className="hidden pointer-coarse:inline">{hint.touch}</span>
          </span>
        ) : null}
      </button>
      <span role="status" className="sr-only">{status === "over" ? `Oyun bitti. Skor: ${score}` : ""}</span>
    </>
  );
}
