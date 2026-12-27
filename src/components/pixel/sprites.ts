/**
 * Piksel ikon verileri. Harfler PixelSprite paletindeki renklere karşılık gelir.
 * Dinozor burada yoktur: tek çizimi public/images/dino-sheet.webp, tek bileşeni components/brand/animated-dino.tsx.
 */
export const GAMEPAD = [
  "..pppppppppp..",
  ".pppppppppppp.",
  "ppkppppppppapp",
  "pkkkppppppapap",
  "ppkppppppppapp",
  "pppp..pp..pppp",
  ".ppp......ppp.",
];

/** Altbilgideki dinozor oyununun engelleri (l: ışık rengi, k: koyu kontur). Her piksel ekranda 2px'tir. */
export const CACTUS_SMALL = [
  "..kkkk..",
  "..kllk..",
  "kkkllkkk",
  "klkllklk",
  "klkllklk",
  "kllllllk",
  "kkkllkkk",
  "..kllk..",
  "..kllk..",
  "..kkkk..",
];
export const CACTUS_TALL = [
  "...kkk...",
  "...klk...",
  "...klkkkk",
  "kkkklkklk",
  "klkklkklk",
  "klkkllllk",
  "kllllkkkk",
  "kkkklk...",
  "...klk...",
  "...klk...",
  "...klk...",
  "...kkk...",
];
export const CACTUS_TWIN = CACTUS_SMALL.map((row) => `${row}.${row}`);
