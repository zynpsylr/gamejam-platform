import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/utils/color";

const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("\n}", css.indexOf(`${selector} {`)));
const tokens = (source: string) => Object.fromEntries([...source.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const dark = tokens(block(":root"));
const light = { ...dark, ...tokens(block(".light")) };
const LEVELS = ["pink", "orange", "lime", "cyan", "violet"];

/** CSS color-mix(in srgb, a p%, b) */
function mix(a: string, percent: string, b: string) {
  const p = parseFloat(percent) / 100;
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(channel(a, i) * p + channel(b, i) * (1 - p)).toString(16).padStart(2, "0")).join("");
}

describe.each([["koyu", dark], ["açık", light]])("seviye renkleri (%s tema)", (_, t) => {
  it.each(LEVELS)("%s: dolgu üzerindeki yazı ve metin tonu en az 4.5:1", (level) => {
    const tinted = mix(t[`--level-${level}`], t["--tint"], t["--background"]);
    expect(contrastRatio(t["--level-ink"], t[`--level-${level}`])).toBeGreaterThanOrEqual(4.5);
    for (const ground of [t["--background"], t["--surface"], tinted]) expect(contrastRatio(t[`--level-${level}-text`], ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t["--foreground"], tinted)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t["--muted-foreground"], tinted)).toBeGreaterThanOrEqual(4.5);
  });
});
