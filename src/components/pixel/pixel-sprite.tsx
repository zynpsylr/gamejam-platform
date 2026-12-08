import { cn } from "@/utils/cn";

/**
 * Piksel sprite çizer. Her satır bir dizgedir; her karakter bir renk token'ına karşılık gelir ('.' boş).
 * Yan yana aynı renkteki pikseller tek <rect> olarak birleştirilir (DOM küçük kalır).
 * Renkler sınıf adlarıyla verilir; bu yüzden sprite etkinlik temasıyla ve açık/koyu temayla renklenir.
 */
export type SpritePalette = Record<string, string>;

/** Sahne paleti: oyun dünyasının ortak renk anahtarları. */
export const STAGE_PALETTE: SpritePalette = {
  w: "fill-stage-foreground",
  k: "fill-stage",
  m: "fill-stage-surface",
  p: "fill-primary",
  s: "fill-secondary",
  a: "fill-accent",
  b: "fill-stage-foreground/70",
};

export function spriteRects(rows: readonly string[], palette: SpritePalette, x = 0, y = 0) {
  const rects: React.ReactNode[] = [];
  rows.forEach((row, py) => {
    let start = 0;
    while (start < row.length) {
      const ch = row[start];
      let end = start + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== "." && palette[ch]) {
        rects.push(<rect key={`${py}-${start}`} x={x + start} y={y + py} width={end - start} height={1} className={palette[ch]} />);
      }
      start = end;
    }
  });
  return rects;
}

export function PixelSprite({
  rows,
  palette = STAGE_PALETTE,
  title,
  className,
}: {
  rows: readonly string[];
  palette?: SpritePalette;
  title?: string;
  className?: string;
}) {
  const w = rows[0].length;
  const h = rows.length;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("pixelated block", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      style={{ aspectRatio: `${w} / ${h}` }}
    >
      {title ? <title>{title}</title> : null}
      {spriteRects(rows, palette)}
    </svg>
  );
}
