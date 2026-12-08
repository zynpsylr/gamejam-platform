import { cn } from "@/utils/cn";

/**
 * GEÇİCİ MASKOT — orijinal BAUNTEK dinozor dosyası sağlanana kadar kullanılan basit, özgün bir piksel çizim.
 * Değiştirmek için yalnızca bu bileşenin içini (ör. <img src="/brand/mascot.svg" className="pixelated" />) güncellemek yeterli;
 * kullanım yerleri `size` ve `title` dışında hiçbir şeye bağlı değildir.
 */
const SPRITE = [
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
const WIDTH = SPRITE[0].length;
const HEIGHT = SPRITE.length;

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
