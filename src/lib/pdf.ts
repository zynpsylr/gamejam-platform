import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { rgb } from "pdf-lib";

let fonts: Promise<[Buffer, Buffer]> | null = null;
/** Türkçe karakterleri içeren gömülü fontlar (Liberation Sans, SIL OFL). */
export function loadPdfFonts() {
  fonts ??= Promise.all([readFile(path.join(process.cwd(), "assets/fonts/LiberationSans-Regular.ttf")), readFile(path.join(process.cwd(), "assets/fonts/LiberationSans-Bold.ttf"))]);
  return fonts;
}
export function hexToRgb(hex: string | null) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  return m ? rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255) : rgb(0.04, 0.34, 0.72);
}
export function wrapText(text: string, width: number, size: number, measure: (t: string, s: number) => number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (measure(next, size) > width && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}
