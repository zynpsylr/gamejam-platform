import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/utils/color";

const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("\n}", css.indexOf(`${selector} {`)));
const tokens = (source: string) => Object.fromEntries([...source.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const dark = tokens(block(":root"));
const light = { ...dark, ...tokens(block(".light")) };

describe.each([["koyu", dark], ["açık", light]])("tema kontrastı (%s)", (_, t) => {
  it("metin, sakin metin, bağlantı ve ışık tonu sayfa zeminlerinde en az 4.5:1", () => {
    for (const ground of ["--background", "--surface", "--dusk"]) {
      for (const text of ["--foreground", "--muted-foreground", "--lamp-text", "--link", "--error"]) expect(contrastRatio(t[text], t[ground]), `${text} / ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("lamba dolgusundaki yazı ve gece sahnesi metinleri en az 4.5:1", () => {
    expect(contrastRatio(t["--lamp-ink"], t["--lamp"])).toBeGreaterThanOrEqual(4.5);
    for (const ground of ["--night", "--night-deep", "--night-surface"]) {
      for (const text of ["--night-foreground", "--night-muted", "--lamp"]) expect(contrastRatio(t[text], t[ground]), `${text} / ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
