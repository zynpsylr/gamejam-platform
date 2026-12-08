/*
 * Özgün piksel sprite'lar (bu proje için çizildi). Renk anahtarları: components/pixel/pixel-sprite.tsx → STAGE_PALETTE
 *   w = sahne metni (maskot beyazı)   k = sahne zemini (göz, detay)   m = sahne yüzeyi
 *   p = ana renk   s = ikincil renk   a = vurgu   b = yarı saydam beyaz (gölge/göbek)
 *
 * DINO_*: GEÇİCİ maskot. BAUNTEK'in orijinal dinozor dosyası gelince yalnızca bu diziler (ya da EventMascot görseli) değişir.
 */

/** Ayakta duran dinozor (22×19). Göz ve ağız sahne zemini rengiyle, sırt dikenleri vurgu rengiyle. */
export const DINO_IDLE = [
  "............wwwwwww...",
  "...........wwwwwwwww..",
  "...........wwkkwwwwww.",
  "..........awwkkwwwwww.",
  "...........wwwwwwwwww.",
  "..........awwwwwwwwww.",
  "...........wwwwwkkkkk.",
  "..........awwwwwwww...",
  "..........wwwwww......",
  "..a......wwwwwwww.....",
  "..ww....wwwwwwwwww.ww.",
  "...ww..wwwwwwwwwwww...",
  "...wwwwwwwwwwwwwww....",
  "....wwwwwwwwwwwwww....",
  ".....wwwwwwwwwwww.....",
  "......wwwwwwwwww......",
  "......www....www......",
  "......ww.....ww.......",
  "......www....www......",
];

/** Göz kırpma karesi: DINO_IDLE ile aynı, yalnızca göz kapalı. */
export const DINO_BLINK = DINO_IDLE.map((row, i) => (i === 2 ? row.replace("kk", "ww") : row));

/** Koşan dinozor, iki kare (footer'daki yürüyüş). */
export const DINO_RUN_A = [
  "............wwwwwww...",
  "...........wwwwwwwww..",
  "...........wwkkwwwwww.",
  "..........awwkkwwwwww.",
  "...........wwwwwwwwww.",
  "..........awwwwwwwwww.",
  "...........wwwwwkkkkk.",
  "..........awwwwwwww...",
  "..........wwwwww......",
  "..a......wwwwwwww.....",
  "..ww....wwwwwwwwww.ww.",
  "...ww..wwwwwwwwwwww...",
  "...wwwwwwwwwwwwwww....",
  "....wwwwwwwwwwwwww....",
  ".....wwwwwwwwwwww.....",
  "......wwwwwwwwww......",
  ".....www.....www......",
  "....ww.........ww.....",
  "....www........www....",
];
export const DINO_RUN_B = [
  "............wwwwwww...",
  "...........wwwwwwwww..",
  "...........wwkkwwwwww.",
  "..........awwkkwwwwww.",
  "...........wwwwwwwwww.",
  "..........awwwwwwwwww.",
  "...........wwwwwkkkkk.",
  "..........awwwwwwww...",
  "..........wwwwww......",
  "..a......wwwwwwww.....",
  "..ww....wwwwwwwwww.ww.",
  "...ww..wwwwwwwwwwww...",
  "...wwwwwwwwwwwwwww....",
  "....wwwwwwwwwwwwww....",
  ".....wwwwwwwwwwww.....",
  "......wwwwwwwwww......",
  ".......www..www.......",
  "........ww.ww.........",
  "........wwwwww........",
];

export const GAMEPAD = [
  "..pppppppppp..",
  ".pppppppppppp.",
  "ppkppppppppapp",
  "pkkkppppppapap",
  "ppkppppppppapp",
  "pppp..pp..pppp",
  ".ppp......ppp.",
];

export const PENCIL = [
  "......aa",
  ".....abb",
  "....www.",
  "...www..",
  "..www...",
  ".www....",
  "bww.....",
  "bb......",
];

export const CODE_TAG = [
  "...p.....a.p...",
  "..p......a..p..",
  ".p......a....p.",
  "p.......a.....p",
  ".p.....a.....p.",
  "..p....a....p..",
  "...p..a....p...",
];

/** Yüzen "XP" kristali. */
export const GEM = ["...a...", "..aaa..", ".aawaa.", "aaawaaa", ".aaaaa.", "..aaa..", "...a..."];

export const HEART = [".pp.pp.", "ppppppp", "ppwpppp", ".ppppp.", "..ppp..", "...p..."];

export const CLOUD = [
  "......mmmm......",
  "....mmmmmmmm....",
  "..mmmmmmmmmmmm..",
  "mmmmmmmmmmmmmmmm",
  ".mmmmmmmmmmmmmm.",
];

/** Bayrak (tamamlanan aşama). */
export const FLAG = ["waaaa.", "waaaaa", "waaaa.", "w.....", "w.....", "w.....", "w.....", "www..."];

/** Kilit (sıradaki aşama). */
export const LOCK = ["..www..", ".w...w.", ".w...w.", "wwwwwww", "www.www", "wwwkwww", "wwwwwww"];

/** Aşama simgeleri (9×9). */
export const STEP_ICONS: Record<string, readonly string[]> = {
  application: ["wwwwww...", "w....ww..", "w.pp..ww.", "w......w.", "w.pppp.w.", "w......w.", "w.ppp..w.", "w......w.", "wwwwwwww."],
  training: [".........", "wwww.wwww", "w..w.w..w", "w.pw.wp.w", "w..w.w..w", "w.pw.wp.w", "w..w.w..w", "wwwwwwwww", "....w...."],
  team: ["..ww..aa.", ".wwww.aaa", ".wwww.aaa", "..ww..aa.", ".......a.", "wwwwwaaaa", "wwwwwaaaa", "wwwwwaaaa", "........."],
  jam: [".........", ".ppppppp.", "ppppppppp", "pwpppppap", "wwwppppap", "pwppppapp", "ppp...ppp", "pp.....pp", "........."],
  results: ["aaaaaaaaa", "a.aaaaa.a", "a.aaaaa.a", ".aaaaaaa.", "..aaaaa..", "...aaa...", "....a....", "...aaa...", "..aaaaa.."],
};

/** Bölüm başlıklarının yanındaki küçük simgeler (7×7). */
export const SECTION_ICONS: Record<string, readonly string[]> = {
  scroll: ["wwwww..", "w...ww.", "w.p..w.", "w.ppp.w", "w.....w", "w.pp..w", "wwwwwww"],
  map: ["a.....w", ".a...w.", "..a.w..", "...a...", "..w.a..", ".w...a.", "w.....a"],
  star: ["...a...", "...a...", "aaaaaaa", ".aaaaa.", "..aaa..", ".aa.aa.", "a.....a"],
  joystick: ["..aaa..", "..aaa..", "...w...", "...w...", "wwwwwww", "wpwwwpw", "wwwwwww"],
  question: [".wwwww.", "ww...ww", "....ww.", "...ww..", "...w...", ".......", "...w..."],
};

/** Piksel ağaç (yeşillik). */
export const TREE = ["..aa..", ".aaaa.", "aaaaaa", "aaaaaa", ".aaaa.", "..m...", "..m..."];
