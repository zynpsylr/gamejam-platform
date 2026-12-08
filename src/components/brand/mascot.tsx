import { cn } from "@/utils/cn";

/**
 * GEÇİCİ MASKOT — orijinal BAUNTEK dinozor dosyası sağlanana kadar kullanılan basit, özgün bir piksel çizim.
 * Değiştirmek için yalnızca bu bileşenin içini (ör. <img src="/brand/mascot.svg" className="pixelated" />) güncellemek yeterli;
 * kullanım yerleri `size` ve `title` dışında hiçbir şeye bağlı değildir.
 */
export const MASCOT_SPRITE = [
  "..........#####.",
  ".........#######",
  ".........##.####",
  "....#.#..#######",
  "...#######.###..",
  "..############..",
  ".###########.#..",
  "##.#########....",
  "#...#######.....",
  "....##...##.....",
  "....###..###....",
];
export const MASCOT_WIDTH = MASCOT_SPRITE[0].length;
export const MASCOT_HEIGHT = MASCOT_SPRITE.length;
const SPRITE = MASCOT_SPRITE;
const WIDTH = MASCOT_WIDTH;
const HEIGHT = MASCOT_HEIGHT;

type MascotProps = {
  /** Piksel başına ekran pikseli (tam sayı ölçek: 1, 2, 3, 4…). */
  scale?: 1 | 2 | 3 | 4 | 6 | 8;
  /** Bilgi taşıyorsa anlamlı metin; dekoratifse boş bırakın. */
  title?: string;
  className?: string;
};

export function Mascot({ scale = 2, title, className }: MascotProps) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width={WIDTH * scale}
      height={HEIGHT * scale}
      className={cn("mascot pixelated shrink-0 fill-current", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      data-placeholder="mascot"
    >
      {title ? <title>{title}</title> : null}
      {SPRITE.flatMap((row, y) =>
        [...row].map((cell, x) => (cell === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)),
      )}
    </svg>
  );
}

/** Maskot piksellerini başka bir SVG sahnenin içine çizer (ör. etkinlik sahnesi). */
export function MascotPixels({ x = 0, y = 0, className }: { x?: number; y?: number; className?: string }) {
  return (
    <g transform={`translate(${x} ${y})`} className={className} data-placeholder="mascot">
      {SPRITE.flatMap((row, py) =>
        [...row].map((cell, px) => (cell === "#" ? <rect key={`${px}-${py}`} x={px} y={py} width={1} height={1} /> : null)),
      )}
    </g>
  );
}
