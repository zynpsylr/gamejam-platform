import type { ReactNode } from "react";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { CLOUD, CODE_TAG, DINO_BLINK, DINO_IDLE, GAMEPAD, GEM, HEART, PENCIL, TREE } from "@/components/pixel/sprites";
import { spriteRects } from "@/components/pixel/pixel-sprite";
import { ParallaxScene } from "@/components/home/parallax-scene";
import { cn } from "@/utils/cn";

/*
 * Hero oyun dünyası: tam genişlikte, katmanlı piksel sahne.
 *   gökyüzü bantları → yıldızlar (göz kırpar) → bulutlar (süzülür) → Balıkesir silüeti (Saat Kulesi, üniversite,
 *   Teknokent; pencereler yanıp söner) → yeşil tepeler ve ağaçlar → devre desenli zemin (turkuaz ışıklar akar).
 * Önde bir oyun geliştirme masası (ekranlarda kod yazılır) ve göz kırpan maskot durur; etrafta yüzen nesneler var.
 * İlham: 2026 BAUNTEK Game Jam afişinin şehir + beyaz dinozor + devre dili ve atmosferik "çalışma sahnesi" hero'ları;
 * çizimler bu proje için özgün olarak yapıldı.
 * Bütün renkler etkinlik temasından (CSS değişkenleri) gelir; hiçbir hex değeri yoktur.
 */

/** Deterministik sözde rastgele (sunucu ve istemci aynı sahneyi çizer). */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const rand = seeded(7);
const STARS = Array.from({ length: 46 }, () => ({
  x: rand() * 100,
  y: rand() * 62,
  big: rand() > 0.85,
  accent: rand() > 0.88,
  delay: Math.round(rand() * 4000),
}));

/** Hafif kar: az sayıda piksel tane, yavaş düşer. "Hareketi azalt" açıkken gizlenir (globals.css → .snowflake). */
const snowRand = seeded(42);
const SNOW = Array.from({ length: 16 }, () => ({
  x: snowRand() * 100,
  big: snowRand() > 0.7,
  duration: 14 + Math.round(snowRand() * 12),
  delay: -Math.round(snowRand() * 26),
  drift: Math.round((snowRand() - 0.5) * 60),
}));

/** Uzak şehir/kampüs silüeti: 4 px birimli bina blokları ve pencereler. */
function Skyline() {
  const r = seeded(21);
  const buildings: ReactNode[] = [];
  const windows: ReactNode[] = [];
  let x = 0;
  let i = 0;
  while (x < 400) {
    const w = 10 + Math.floor(r() * 14);
    const h = 14 + Math.floor(r() * 30);
    buildings.push(<rect key={`b${i}`} x={x} y={60 - h} width={w} height={h} className="fill-stage-surface" />);
    if (r() > 0.6) buildings.push(<rect key={`a${i}`} x={x + Math.floor(w / 2)} y={60 - h - 4} width={1} height={4} className="fill-stage-surface" />);
    for (let wy = 60 - h + 3; wy < 56; wy += 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        const v = r();
        if (v > 0.72) {
          windows.push(
            <rect
              key={`w${wx}-${wy}`}
              x={wx}
              y={wy}
              width={1}
              height={2}
              className={cn(v > 0.94 ? "fill-accent window-blink" : "fill-primary/50", v > 0.97 && "fill-primary")}
              style={v > 0.94 ? { animationDelay: `${Math.round(v * 9000)}ms` } : undefined}
            />,
          );
        }
      }
    }
    x += w + 1 + Math.floor(r() * 4);
    i++;
  }
  return (
    <svg viewBox="0 0 400 60" preserveAspectRatio="xMidYMax slice" className="pixelated absolute inset-x-0 bottom-[108px] h-[260px] w-full">
      {buildings}
      {windows}
      <Landmarks />
    </svg>
  );
}

/**
 * Simge yapılar (özgün, sadeleştirilmiş): Saat Kulesi, üniversite binası (sütunlu), Teknokent (cam kule + anten).
 * Silüetin ortasına yakın durur; mobilde de görünür kalır.
 */
function Landmarks() {
  return (
    <g transform="translate(18 0)">
      {/* Üniversite: geniş, sütunlu bina ve basamaklı alınlık */}
      <rect x={160} y={40} width={34} height={20} className="fill-secondary/70" />
      <rect x={162} y={37} width={30} height={3} className="fill-secondary/70" />
      <rect x={166} y={34} width={22} height={3} className="fill-secondary/70" />
      <rect x={172} y={31} width={10} height={3} className="fill-secondary/70" />
      {[163, 168, 173, 178, 183, 188].map((x) => (
        <rect key={x} x={x} y={43} width={1} height={15} className="fill-stage-foreground/25" />
      ))}
      <rect x={160} y={41} width={34} height={1} className="fill-stage-foreground/20" />
      {/* Saat Kulesi: ince gövde, saat kadranı, sivri çatı */}
      <rect x={203} y={22} width={10} height={38} className="fill-secondary/70" />
      <rect x={201} y={20} width={14} height={3} className="fill-secondary/70" />
      <rect x={204} y={16} width={8} height={4} className="fill-secondary/70" />
      <rect x={206} y={12} width={4} height={4} className="fill-secondary/70" />
      <rect x={207} y={8} width={2} height={4} className="fill-secondary/70" />
      <rect x={205} y={25} width={6} height={6} className="fill-stage-foreground/85" />
      <rect x={207} y={26} width={1} height={3} className="fill-stage" />
      <rect x={207} y={28} width={3} height={1} className="fill-stage" />
      <rect x={207} y={34} width={2} height={3} className="window-blink fill-accent" style={{ animationDelay: "1.5s" }} />
      <rect x={207} y={41} width={2} height={3} className="fill-primary/60" />
      <rect x={207} y={48} width={2} height={3} className="fill-primary/60" />
      {/* Teknokent: cam kule, ızgara pencereler, anten ışığı */}
      <rect x={224} y={18} width={18} height={42} className="fill-secondary/70" />
      <rect x={232} y={10} width={1} height={8} className="fill-secondary/70" />
      <rect x={231} y={8} width={3} height={2} className="blink fill-error" />
      {Array.from({ length: 9 }, (_, row) =>
        Array.from({ length: 4 }, (_, col) => (
          <rect key={`t${row}-${col}`} x={226 + col * 4} y={21 + row * 4} width={2} height={2} className={(row + col) % 3 === 0 ? "fill-primary" : "fill-primary/35"} />
        )),
      )}
    </g>
  );
}

function Hills() {
  const heights = [6, 8, 11, 13, 12, 9, 7, 8, 11, 15, 17, 16, 13, 10, 9, 11, 14, 13, 10, 7, 6, 8, 10, 9, 7, 5, 6, 9, 12, 14, 12, 9];
  return (
    <svg viewBox="0 0 256 20" preserveAspectRatio="xMidYMax slice" className="pixelated absolute inset-x-0 bottom-[108px] h-[72px] w-full">
      {heights.map((h, i) => (
        <rect key={i} x={i * 8} y={20 - h} width={8} height={h} className="fill-secondary/45" />
      ))}
      {heights.map((h, i) => (
        <rect key={`t${i}`} x={i * 8} y={20 - h} width={8} height={1} className="fill-accent/40" />
      ))}
      {[3, 9, 14, 21, 26, 30].map((i) => (
        <g key={`tree${i}`}>{spriteRects(TREE, { a: "fill-accent/70", m: "fill-stage-surface" }, i * 8 + 1, 20 - heights[i] - 7)}</g>
      ))}
    </svg>
  );
}

/**
 * Zemin: üstte çim çizgisi, altında koyu mavi devre kartı. Turkuaz devre yolları üzerinde ışık darbeleri akar
 * (stroke-dashoffset animasyonu). Desen 60 birimde bir tekrar eder.
 */
const TRACES = ["M0 7 H14 V12 H30 V5 H46 V10 H60", "M0 15 H8 V19 H24 V15 H38 V20 H52 V16 H60", "M5 24 H20 V21 H44 V25 H60"];

function Ground() {
  return (
    <svg viewBox="0 0 480 28" preserveAspectRatio="xMinYMin slice" className="pixelated absolute inset-x-0 bottom-0 h-28 w-full">
      <rect width="480" height="28" className="fill-stage" />
      <rect y="2" width="480" height="26" className="fill-secondary/35" />
      {Array.from({ length: 8 }, (_, tile) => (
        <g key={tile} transform={`translate(${tile * 60} 0)`}>
          {TRACES.map((d, i) => (
            <path key={i} d={d} className="fill-none stroke-primary/45" strokeWidth={1} />
          ))}
          {TRACES.map((d, i) => (
            <path key={`p${i}`} d={d} className="circuit-pulse fill-none stroke-stage-foreground" strokeWidth={1} style={{ animationDelay: `${-(tile * 700 + i * 1100)}ms` }} />
          ))}
          <rect x={13} y={11} width={3} height={3} className="fill-primary" />
          <rect x={37} y={14} width={3} height={3} className="fill-accent/80" />
          <rect x={43} y={24} width={3} height={3} className="fill-primary" />
        </g>
      ))}
      <rect width="480" height="1" className="fill-accent" />
      <rect y="1" width="480" height="1" className="fill-primary" />
    </svg>
  );
}

/** Oyun geliştirme masası: iki ekran (kod + oyun), klavye, kupa. Ekrandaki kod satırları sırayla "yazılır". */
function Workstation() {
  const codeLines = [
    { x: 3, w: 9, c: "fill-primary" },
    { x: 5, w: 7, c: "fill-accent" },
    { x: 5, w: 10, c: "fill-stage-foreground/70" },
    { x: 3, w: 6, c: "fill-primary" },
    { x: 5, w: 8, c: "fill-accent" },
  ];
  return (
    <svg viewBox="0 0 56 34" className="pixelated block w-full" aria-hidden>
      {/* sol ekran: kod */}
      <rect x={2} y={0} width={24} height={17} className="fill-stage-foreground/80" />
      <rect x={3} y={1} width={22} height={15} className="fill-stage" />
      {codeLines.map((l, i) => (
        <rect key={i} x={l.x} y={3 + i * 2.5} width={l.w} height={1} className={`code-type ${l.c}`} style={{ animationDelay: `${i * 0.6}s` }} />
      ))}
      <rect x={12} y={17} width={4} height={3} className="fill-stage-foreground/60" />
      {/* sağ ekran: oyun sahnesi */}
      <rect x={29} y={2} width={22} height={15} className="fill-stage-foreground/80" />
      <rect x={30} y={3} width={20} height={13} className="fill-secondary/60" />
      <rect x={30} y={13} width={20} height={3} className="fill-primary/70" />
      <rect x={33} y={9} width={3} height={4} className="screen-hop fill-stage-foreground" />
      <rect x={42} y={7} width={5} height={1} className="fill-accent" />
      <rect x={44} y={5} width={1} height={1} className="blink fill-accent" />
      <rect x={38} y={17} width={4} height={3} className="fill-stage-foreground/60" />
      {/* masa */}
      <rect x={0} y={20} width={56} height={2} className="fill-stage-foreground/45" />
      <rect x={2} y={22} width={2} height={12} className="fill-stage-foreground/30" />
      <rect x={52} y={22} width={2} height={12} className="fill-stage-foreground/30" />
      {/* klavye ve kupa */}
      <rect x={8} y={18} width={14} height={2} className="fill-stage-surface" />
      <rect x={46} y={16} width={3} height={4} className="fill-accent" />
    </svg>
  );
}

/** Yüzen platform (karo blokları). */
function Platform({ tiles }: { tiles: number }) {
  return (
    <svg viewBox={`0 0 ${tiles * 8} 6`} className="pixelated block h-6" style={{ width: `${tiles * 2}rem` }} aria-hidden>
      {Array.from({ length: tiles }, (_, i) => (
        <g key={i}>
          <rect x={i * 8} y={0} width={8} height={6} className="fill-secondary" />
          <rect x={i * 8} y={0} width={8} height={1} className="fill-primary" />
          <rect x={i * 8 + 7} y={1} width={1} height={5} className="fill-stage/40" />
          <rect x={i * 8 + 2} y={2} width={2} height={2} className="fill-stage-foreground/25" />
        </g>
      ))}
    </svg>
  );
}

export function HeroWorld({ children, mascot, bubble }: { children: ReactNode; mascot?: ReactNode; bubble?: string }) {
  return (
    <ParallaxScene className="hero-world relative isolate overflow-hidden bg-stage text-stage-foreground">
      {/* Arka plan katmanları (dekoratif) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="sky-bands absolute inset-0" />
        <div className="parallax-layer absolute inset-0" style={{ "--depth": 0.08 } as React.CSSProperties}>
          {STARS.map((s, i) => (
            <span
              key={i}
              className={cn("star absolute", s.big ? "size-1.5" : "size-1", s.accent ? "bg-accent" : "bg-stage-foreground")}
              style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.delay}ms` }}
            />
          ))}
        </div>
        <div className="parallax-layer absolute inset-0" style={{ "--depth": 0.14 } as React.CSSProperties}>
          <PixelSprite rows={CLOUD} className="cloud-drift absolute top-[14%] w-32 opacity-70" />
          <PixelSprite rows={CLOUD} className="cloud-drift cloud-slow absolute top-[30%] w-20 opacity-50" />
        </div>
        <div className="parallax-layer absolute inset-0" style={{ "--depth": 0.22 } as React.CSSProperties}>
          <Skyline />
        </div>
        <div className="parallax-layer absolute inset-0" style={{ "--depth": 0.32 } as React.CSSProperties}>
          <Hills />
        </div>
        <Ground />
        {SNOW.map((f, i) => (
          <span
            key={i}
            className={cn("snowflake absolute top-0 bg-stage-foreground", f.big ? "size-1.5 opacity-80" : "size-1 opacity-60")}
            style={{ left: `${f.x}%`, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, "--drift": `${f.drift}px` } as React.CSSProperties}
          />
        ))}
      </div>

      {children}

      {/* Sahne nesneleri: masaüstünde sağda, mobilde metnin altında */}
      <div aria-hidden className="pointer-events-none relative mx-auto mb-[108px] h-[230px] w-full max-w-6xl sm:h-[300px] lg:absolute lg:mb-0 lg:inset-x-0 lg:bottom-28 lg:h-[440px]">
        <div className="absolute right-[6%] bottom-0 w-[44%] max-w-[180px] sm:max-w-[220px] lg:right-[6%] lg:w-[22%] lg:max-w-[280px]">
          {bubble ? (
            <p className="bubble-pop absolute -top-14 right-0 z-10 bg-stage-foreground px-3 py-2 font-display text-sm whitespace-nowrap text-stage shadow-[4px_4px_0_0_var(--secondary)] sm:text-base">
              {bubble}
              <span className="absolute -bottom-2 right-10 size-3 bg-stage-foreground" />
            </p>
          ) : null}
          <div className="dino-land">
            {mascot ?? (
              <div className="dino-idle relative">
                <PixelSprite rows={DINO_IDLE} className="w-full" />
                <PixelSprite rows={DINO_BLINK} className="eye-blink absolute inset-0 w-full" />
              </div>
            )}
          </div>
        </div>
        <div className="absolute right-[46%] bottom-0 hidden w-[28%] max-w-[240px] sm:block lg:right-[23%] lg:w-[13%]">
          <Workstation />
        </div>
        <div className="parallax-layer absolute top-[30%] left-[4%] lg:top-[24%] lg:left-[52%]" style={{ "--depth": -0.06 } as React.CSSProperties}>
          <PixelSprite rows={GAMEPAD} className="float-a mb-1 ml-6 w-16 sm:w-20" />
          <Platform tiles={4} />
        </div>
        <div className="parallax-layer absolute top-[6%] left-[30%] lg:top-[4%] lg:left-[64%]" style={{ "--depth": -0.1 } as React.CSSProperties}>
          <PixelSprite rows={CODE_TAG} className="float-b w-16 sm:w-24" />
        </div>
        <div className="parallax-layer absolute top-[4%] right-[8%] lg:top-[10%] lg:right-[4%]" style={{ "--depth": -0.12 } as React.CSSProperties}>
          <PixelSprite rows={PENCIL} className="float-c w-10 sm:w-12" />
        </div>
        <div className="parallax-layer absolute top-[58%] left-[34%] hidden sm:block lg:top-[56%] lg:left-[57%]" style={{ "--depth": -0.04 } as React.CSSProperties}>
          <PixelSprite rows={GEM} className="float-b w-7" />
        </div>
        <div className="parallax-layer absolute top-[18%] left-[12%] hidden lg:block lg:left-[90%] lg:top-[8%]" style={{ "--depth": -0.08 } as React.CSSProperties}>
          <PixelSprite rows={HEART} className="float-a w-7" />
        </div>
      </div>
    </ParallaxScene>
  );
}
