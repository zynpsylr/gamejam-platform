import { readFileSync } from "node:fs";
import sharp from "sharp";
import { expect, it } from "vitest";

it("sekme simgesi 16, 32 ve 48 piksel boyutlarını içerir", () => {
  const ico = readFileSync("src/app/favicon.ico");
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico.readUInt8(6 + i * 16));
  expect(sizes).toEqual([16, 32, 48]);
});

it.each([["icon.png", 192], ["apple-icon.png", 180]])("%s %d piksel karedir ve saydam değildir", async (file, size) => {
  const image = sharp(`src/app/${file}`);
  expect(await image.metadata()).toMatchObject({ width: size, height: size });
  expect((await image.stats()).isOpaque).toBe(true);
});
