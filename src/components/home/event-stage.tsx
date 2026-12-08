import type { ReactNode } from "react";
import { MascotPixels, MASCOT_HEIGHT, MASCOT_WIDTH } from "@/components/brand/mascot";
import { cn } from "@/utils/cn";

/*
 * Etkinlik sahnesi: hero'nun sağındaki "oyun ekranı". Tamamı 64×40 piksellik özgün bir SVG çizimidir;
 * renkleri CSS değişkenlerinden gelir, bu yüzden her etkinlik kendi temasıyla çizilir.
 * Motifler etkinliğin iki rolünü anlatır: kod (</>) ve tasarım (kalem), ortada da oyun kolu.
 * Maskot zeminde durur; etkinliğe özel maskot görseli varsa SVG maskotun yerine o gösterilir.
 */

const W = 64;
const H = 40;
const GROUND = 33;

const GAMEPAD = [
  "..########..",
  ".##########.",
  "##o######o##",
  "#ooo####o#o#",
  "##o######o##",
  "###..##..###",
  ".##......##.",
];

const PENCIL = [".....##", "....#o#", "...###.", "..###..", ".###...", "o##....", "oo.....",];

const LT = ["...#", "..#.", ".#..", "#...", ".#..", "..#.", "...#"];
const SLASH = ["..#", "..#", ".#.", ".#.", ".#.", "#..", "#.."];
const GT = ["#...", ".#..", "..#.", "...#", "..#.", ".#..", "#..."];
const CODE = LT.map((row, i) => `${row}.${SLASH[i]}.${GT[i]}`);

const STARS: [number, number][] = [
  [3, 6], [20, 5], [24, 19], [33, 7], [38, 16], [45, 6], [60, 20], [62, 5], [4, 22], [31, 25], [57, 25],
];
const BRIGHT_STARS: [number, number][] = [[18, 14], [42, 11], [60, 13]];

/** Uzak tepeler: 4 piksellik sütunların yükseklikleri (zemin çizgisinden yukarı). */
const HILLS = [3, 4, 6, 5, 3, 2, 3, 5, 7, 8, 6, 4, 4, 6, 4, 3];

function Sprite({ rows, x, y, body, detail }: { rows: string[]; x: number; y: number; body: string; detail?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {rows.flatMap((row, py) =>
        [...row].map((cell, px) =>
          cell === "." ? null : <rect key={`${px}-${py}`} x={px} y={py} width={1} height={1} className={cell === "o" ? detail : body} />,
        ),
      )}
    </g>
  );
}

function Planet({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const cells: ReactNode[] = [];
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d > r * r + r * 0.6) continue;
      const lit = (x - cx + 2) ** 2 + (y - cy + 2) ** 2 <= (r - 2) ** 2;
      cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} className={lit ? "fill-primary/45" : "fill-secondary"} />);
    }
  }
  return <g>{cells}</g>;
}

export function EventStage({
  hud,
  bubble,
  customMascot,
  label,
  className,
}: {
  /** Sahnenin üst şeridi (aşama ve kontenjan gibi gerçek veriler). */
  hud?: ReactNode;
  /** Maskotun konuşma balonu (görsel tekrar; bilgi sayfada metin olarak da bulunur). */
  bubble?: string;
  /** Etkinliğe özel maskot (görsel). Yoksa SVG maskot çizilir. */
  customMascot?: ReactNode;
  label: string;
  className?: string;
}) {
  const mascotX = 40;
  const mascotY = GROUND - MASCOT_HEIGHT;
  return (
    <figure className={cn("relative overflow-hidden border-2 border-secondary bg-stage text-stage-foreground shadow-pixel", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="pixelated block h-auto w-full" role="img" aria-label={label}>
        <rect width={W} height={H} className="fill-stage" />
        {STARS.map(([x, y]) => (
          <rect key={`s${x}-${y}`} x={x} y={y} width={1} height={1} className="fill-stage-foreground/45" />
        ))}
        {BRIGHT_STARS.map(([x, y]) => (
          <g key={`b${x}-${y}`} className="fill-accent">
            <rect x={x} y={y - 1} width={1} height={3} />
            <rect x={x - 1} y={y} width={3} height={1} />
          </g>
        ))}
        <Planet cx={53} cy={12} r={5} />
        {HILLS.map((h, i) => (
          <rect key={`h${i}`} x={i * 4} y={GROUND - h} width={4} height={h} className="fill-stage-surface" />
        ))}
        {/* Zemin: üst çizgi + kaydırmalı tuğla dokusu */}
        <rect x={0} y={GROUND} width={W} height={1} className="fill-primary" />
        <rect x={0} y={GROUND + 1} width={W} height={H - GROUND - 1} className="fill-secondary" />
        {Array.from({ length: Math.ceil((H - GROUND - 1) / 3) }, (_, row) =>
          Array.from({ length: W / 6 + 1 }, (_, col) => (
            <rect key={`g${row}-${col}`} x={col * 6 + (row % 2 ? 3 : 0)} y={GROUND + 1 + row * 3} width={1} height={2} className="fill-stage/50" />
          )),
        )}
        {/* Yüzen platform ve oyun kolu */}
        <rect x={4} y={24} width={14} height={1} className="fill-primary" />
        <rect x={4} y={25} width={14} height={3} className="fill-secondary" />
        <rect x={8} y={25} width={1} height={3} className="fill-stage/50" />
        <rect x={13} y={25} width={1} height={3} className="fill-stage/50" />
        <Sprite rows={GAMEPAD} x={5} y={17} body="fill-accent" detail="fill-stage" />
        <Sprite rows={CODE} x={6} y={6} body="fill-primary" />
        <Sprite rows={PENCIL} x={27} y={8} body="fill-stage-foreground/85" detail="fill-accent" />
        {customMascot ? null : (
          <g className="animate-idle-cell">
            <MascotPixels x={mascotX} y={mascotY} className="fill-stage-foreground" />
          </g>
        )}
      </svg>
      {customMascot ? (
        <div
          className="animate-idle absolute"
          style={{ left: `${(mascotX / W) * 100}%`, bottom: `${((H - GROUND) / H) * 100}%`, width: `${(MASCOT_WIDTH / W) * 100 * 1.2}%` }}
        >
          {customMascot}
        </div>
      ) : null}
      {bubble ? (
        <p
          aria-hidden
          className="absolute max-w-[45%] bg-stage-foreground px-2 py-1 font-display text-xs leading-tight text-stage shadow-[3px_3px_0_0_var(--secondary)] sm:text-base"
          style={{ right: `${((W - mascotX - 16) / W) * 100}%`, bottom: `${((H - mascotY + 2) / H) * 100}%` }}
        >
          {bubble}
        </p>
      ) : null}
      {hud ? <figcaption className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-stage-surface/90 px-3 py-1.5 text-xs sm:text-sm">{hud}</figcaption> : null}
    </figure>
  );
}
