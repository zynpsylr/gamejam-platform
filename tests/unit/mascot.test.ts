import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/** Dinozorun tek çizimi vardır; başka bir sprite ya da görsel eklenirse bu test uyarır. */
it("dinozor her yerde aynı görselden gelir", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(tsx?|css)$/.test(f) && !f.startsWith("generated"));
  const sheets = files.flatMap((f) => readFileSync(join("src", f), "utf8").match(/\/images\/[\w-]*dino[\w-]*\.\w+/g) ?? []);
  expect(new Set(sheets)).toEqual(new Set(["/images/dino-sheet.webp"]));
  expect(files.filter((f) => /DINO_|MASCOT_SPRITE/.test(readFileSync(join("src", f), "utf8")))).toEqual([]);
  expect(readdirSync("public/images").filter((f) => f.includes("dino"))).toEqual(["dino-sheet.webp"]);
});
