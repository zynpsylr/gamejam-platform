import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { zipSync } from "fflate";
import { eventIdBySlug, login, resetRateLimits, testDbQuery } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

const FORBIDDEN_SANDBOX = ["allow-same-origin", "allow-top-navigation", "allow-popups", "allow-forms", "allow-modals"];

test("yayınlanmış HTML5 oyunun sayfası da küçük kapaklı düzendedir; oyun yeni sekmede yalıtılmış çalışır, imzasız/kurcalanmış adres 404", async ({ page, request }) => {
  await page.goto("/games");
  await page.goto((await page.getByRole("link", { name: /Kum Saati Feneri/ }).filter({ visible: true }).first().getAttribute("href"))!);
  await expect(page.getByRole("heading", { name: "Kum Saati Feneri", level: 1 }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Kum Saati Feneri kapak görseli" }).filter({ visible: true })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  const play = page.getByRole("link", { name: "Oyunu oyna" }).filter({ visible: true });
  await expect(play).toHaveAttribute("rel", /noopener/);
  const src = new URL((await play.getAttribute("href"))!, page.url()).href;
  const [gamePage] = await Promise.all([page.waitForEvent("popup"), play.click()]);
  await expect(gamePage.locator("canvas#game")).toBeVisible();
  // Oyun sekmesi opak origin'dedir: siteyi açan sayfaya ve çerezlere erişemez.
  expect(await gamePage.evaluate(() => window.opener)).toBeNull();
  expect(await gamePage.evaluate(() => { try { return document.cookie; } catch { return "engellendi"; } })).toBe("engellendi");
  // Oyun betiği CSP altında gerçekten çalışıyor: fener (turuncu) tuvale çizilmiş.
  await expect.poll(() => gamePage.evaluate(() => {
    const c = document.getElementById("game") as HTMLCanvasElement;
    const d = c.getContext("2d")!.getImageData(0, c.height - 14, c.width, 1).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 138) return true;
    return false;
  })).toBe(true);

  const response = await request.get(src);
  expect(response.status()).toBe(200);
  const csp = response.headers()["content-security-policy"];
  expect(csp).toContain("sandbox allow-scripts");
  for (const forbidden of FORBIDDEN_SANDBOX) expect(csp).not.toContain(forbidden);
  expect(csp).toContain("frame-ancestors");
  expect(response.headers()["x-frame-options"]).toBeUndefined();
  const tampered = src.replace(/\/(\d{10})\.([\w-]{32})\//, (_m, exp) => `/${exp}.${"A".repeat(32)}/`);
  expect((await request.get(tampered)).status()).toBe(404);
  expect((await request.get(src.replace("index.html", "../../../package.json"))).status()).toBe(404);
});

test("takım HTML5 derlemesi yükler ve nihai teslim yapar; organizatör yayınlar; süre dolunca teslim kilitlenir", async ({ page }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  const [original] = await testDbQuery<{ competitionStartsAt: Date; competitionEndsAt: Date; submissionDeadline: Date }>('SELECT "competitionStartsAt", "competitionEndsAt", "submissionDeadline" FROM events WHERE id = $1', [eventId]);
  await testDbQuery(`UPDATE events SET "competitionStartsAt" = now() - interval '1 hour' WHERE id = $1`, [eventId]);
  try {
    await login(page, "katilimci3@kamp.test");
    const [team] = await testDbQuery<{ id: string }>(`SELECT id FROM teams WHERE "eventId" = $1 AND name = 'Saat Kedileri'`, [eventId]);
    await page.goto(`/team/${team.id}/game`);
    await page.getByLabel("Oyun adı").fill("Saat Kedisi Koşusu");
    await page.getByLabel("Kısa tanıtım").fill("Geri sayımda büyüyen kediyle engelleri aş.");
    await page.getByLabel("Oyun motoru").fill("Phaser");
    await page.getByRole("button", { name: "Oyun kaydını oluştur" }).click();
    await expect(visible(page, "Oyun bilgileri kaydedildi.")).toBeVisible();

    const dir = path.join(process.cwd(), "prisma", "demo-game");
    const archive = zipSync(Object.fromEntries(readdirSync(dir).map((name) => [name, new Uint8Array(readFileSync(path.join(dir, name)))])));
    await page.getByLabel("HTML5 derlemesi (.zip)").setInputFiles({ name: "kedi.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
    await page.getByLabel("Sürüm notu (isteğe bağlı)").fill("Jam teslimi");
    await page.getByRole("button", { name: "Sürümü yükle" }).click();
    await expect(visible(page, /1\. sürüm yüklendi/)).toBeVisible();
    await page.getByLabel("HTML5 derlemesi (.zip)").setInputFiles({ name: "kotu.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync({ "index.html": new Uint8Array([60]), "server.php": new Uint8Array([60]) })) });
    await page.getByRole("button", { name: "Sürümü yükle" }).click();
    await expect(visible(page, /İzin verilmeyen dosya türü/)).toBeVisible();

    await page.getByRole("button", { name: "Nihai teslim olarak gönder" }).filter({ visible: true }).first().click();
    await expect(visible(page, /Teslim edildi · 1\. sürüm/)).toBeVisible();
    await expect(page.frameLocator("iframe[title='Saat Kedisi Koşusu — oyun'] >> visible=true").first().locator("canvas#game")).toBeVisible();
    const sandbox = await page.locator("iframe[title='Saat Kedisi Koşusu — oyun']").filter({ visible: true }).first().getAttribute("sandbox");
    expect(sandbox).toContain("allow-scripts");
    for (const forbidden of FORBIDDEN_SANDBOX) expect(sandbox).not.toContain(forbidden);

    // Harici sayfada yayınlanan oyun bağlantıyla yeni sürüm olur; nihai teslim takım seçmeden değişmez.
    await page.getByLabel("Oyun sayfası bağlantısı").fill("https://example.com/itch-io/saat-kedisi");
    await page.getByRole("button", { name: "Bağlantıyı ekle" }).click();
    await expect(page.getByRole("link", { name: "Oyun sayfasını aç" }).filter({ visible: true })).toHaveAttribute("href", "https://example.com/itch-io/saat-kedisi");
    await expect(visible(page, /Teslim edildi · 1\. sürüm/)).toBeVisible();

    await testDbQuery(`UPDATE events SET "competitionEndsAt" = now() - interval '1 minute', "submissionDeadline" = now() - interval '1 minute' WHERE id = $1`, [eventId]);
    await page.reload();
    await expect(visible(page, /Teslim süresi doldu/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sürümü yükle" })).toHaveCount(0);

    await page.context().clearCookies();
    await login(page, "organizator.ayse@kamp.test");
    await page.goto(`/admin/events/${eventId}/games`);
    const card = page.locator("li", { has: page.getByRole("heading", { name: "Saat Kedisi Koşusu" }) }).filter({ visible: true }).first();
    await card.getByLabel("Karar").selectOption({ label: "Yayınla" });
    await card.getByRole("button", { name: "Yayın kararını kaydet" }).click();
    await expect(visible(page, "Yayın durumu güncellendi.")).toBeVisible();
    await page.goto("/games?engine=Phaser");
    await expect(page.getByRole("link", { name: /Saat Kedisi Koşusu/ }).filter({ visible: true }).first()).toBeVisible();
  } finally {
    await testDbQuery(`UPDATE events SET "competitionStartsAt" = $2, "competitionEndsAt" = $3, "submissionDeadline" = $4 WHERE id = $1`, [eventId, original.competitionStartsAt, original.competitionEndsAt, original.submissionDeadline]);
  }
});
