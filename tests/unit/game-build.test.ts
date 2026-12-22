import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { GameArchiveError, assertSafeGamePath, findEntry, inspectGameArchive } from "@/modules/games/build";
import { PUBLISH_TRANSITIONS, submissionWindow } from "@/modules/games/rules";
import { embedVideoUrl, gameInfoSchema } from "@/modules/games/schemas";

const zip = (files: Record<string, Uint8Array>) => zipSync(files);
const html = strToU8("<!doctype html><title>x</title>");

describe("HTML5 derleme doğrulaması", () => {
  it("kökte veya tek üst klasörde index.html bulur, __MACOSX ve .DS_Store kayıtlarını atlar", () => {
    expect(inspectGameArchive(zip({ "index.html": html, "game.js": strToU8("1") })).entryPath).toBe("index.html");
    const nested = inspectGameArchive(zip({ "build/index.html": html, "build/a.wasm": new Uint8Array([0, 97, 115, 109]), "__MACOSX/build/._a": strToU8("x"), "build/.DS_Store": strToU8("x") }));
    expect(nested).toMatchObject({ entryPath: "build/index.html", fileCount: 2 });
    expect(() => findEntry(["a/index.html", "b/x.js"])).toThrow(GameArchiveError);
    expect(() => inspectGameArchive(zip({ "game.js": strToU8("1") }))).toThrow(/index.html/);
  });

  it("yol aşımı, gizli dosya, sunucu betiği ve çalıştırılabilir dosyaları reddeder", () => {
    for (const bad of ["../x.html", "/abs.html", "a/../../x.js", "a\\b.js", ".htaccess", "a/.env.js", "x.php", "run.exe", "lib.so", "a.sh"]) {
      expect(() => assertSafeGamePath(bad), bad).toThrow(GameArchiveError);
    }
    expect(() => inspectGameArchive(zip({ "index.html": html, "x.php": strToU8("<?php") }))).toThrow(/İzin verilmeyen/);
    // Uzantısı zararsız görünse de içerik PE/ELF ise reddedilir.
    expect(() => inspectGameArchive(zip({ "index.html": html, "data.bin": new Uint8Array([0x4d, 0x5a, 0, 0]) }))).toThrow(/Çalıştırılabilir/);
    expect(() => inspectGameArchive(zip({ "index.html": html, "a.data": new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 1]) }))).toThrow(/Çalıştırılabilir/);
  });

  it("ZIP olmayan, boş ve büyük açılan (zip bombası) arşivleri reddeder; büyük/küçük harf çakışmasını engeller", () => {
    expect(() => inspectGameArchive(strToU8("not a zip"))).toThrow(/ZIP/);
    expect(() => inspectGameArchive(new Uint8Array())).toThrow(/boş/);
    const bomb = zipSync({ "index.html": html, "big.data": new Uint8Array(130 * 1024 * 1024) }, { level: 9 });
    expect(bomb.length).toBeLessThan(2 * 1024 * 1024);
    expect(() => inspectGameArchive(bomb)).toThrow(/250 MB|120 MB/);
    expect(() => inspectGameArchive(zip({ "index.html": html, "A.js": strToU8("1"), "a.js": strToU8("2") }))).toThrow(/Aynı adlı/);
  });
});

describe("teslim penceresi ve yayın kuralları", () => {
  const H = 3_600_000;
  const now = new Date("2026-12-20T12:00:00Z");
  const at = (h: number) => new Date(now.getTime() + h * H);
  it("yarışma başlangıcı ile teslim son tarihi arasında açık; jüri başlayınca kilitli", () => {
    expect(submissionWindow({ competitionStartsAt: at(1), competitionEndsAt: at(5), submissionDeadline: at(6), juryStartsAt: at(8) }, now)).toMatchObject({ open: false, closed: false, juryStarted: false });
    expect(submissionWindow({ competitionStartsAt: at(-1), competitionEndsAt: at(5), submissionDeadline: null, juryStartsAt: null }, now)).toMatchObject({ open: true, deadline: at(5) });
    expect(submissionWindow({ competitionStartsAt: at(-10), competitionEndsAt: at(-5), submissionDeadline: at(-4), juryStartsAt: at(-1) }, now)).toMatchObject({ open: false, closed: true, juryStarted: true });
    expect(submissionWindow({ competitionStartsAt: null, competitionEndsAt: null, submissionDeadline: null, juryStartsAt: null }, now).open).toBe(false);
  });
  it("yayın durumları yalnızca izinli geçişlerle değişir", () => {
    expect(PUBLISH_TRANSITIONS.PENDING).toEqual(["APPROVED", "REJECTED"]);
    expect(PUBLISH_TRANSITIONS.APPROVED).not.toContain("PENDING");
  });
  it("oyun bilgileri: yalnızca https GitHub/YouTube/Vimeo; video çerezsiz gömme adresine çevrilir", () => {
    expect(gameInfoSchema.safeParse({ title: "Oyun", githubUrl: "http://github.com/a/b" }).success).toBe(false);
    expect(gameInfoSchema.safeParse({ title: "Oyun", githubUrl: "https://evil.example/a/b" }).success).toBe(false);
    expect(gameInfoSchema.safeParse({ title: "Oyun", videoUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(gameInfoSchema.parse({ title: "Oyun", technologies: "Godot, GDScript, Godot" }).technologies).toEqual(["Godot", "GDScript"]);
    expect(embedVideoUrl("https://www.youtube.com/watch?v=abcdef12345")).toBe("https://www.youtube-nocookie.com/embed/abcdef12345");
    expect(embedVideoUrl("https://vimeo.com/123456")).toBe("https://player.vimeo.com/video/123456?dnt=1");
    expect(embedVideoUrl("https://example.com/v")).toBeNull();
  });
});
