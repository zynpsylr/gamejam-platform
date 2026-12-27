import { expect, test, type Page } from "@playwright/test";

const strip = (page: Page) => page.getByRole("button", { name: /^Dinozor oyunu/ });

test("boşluk tuşu oyunu başlatır, zıplatır; çarpınca biter ve yeniden başlar", async ({ page }) => {
  await page.goto("/events");
  const game = strip(page);
  await game.scrollIntoViewIfNeeded();
  await expect(game).toHaveAttribute("data-status", "idle");
  expect((await game.boundingBox())!.height).toBe(119);

  // Sayfa etkileşimli olana kadar basılan tuş oyuna ulaşmaz; başlayana kadar denenir.
  await expect(async () => {
    await game.scrollIntoViewIfNeeded();
    await page.keyboard.press("Space");
    await expect(game).toHaveAttribute("data-status", "playing", { timeout: 300 });
  }).toPass();
  const scroll = await page.evaluate(() => window.scrollY);
  const dino = game.locator("[data-dino]");
  const ground = (await dino.boundingBox())!.y;
  await page.keyboard.press("Space");
  await expect.poll(async () => (await dino.boundingBox())!.y).toBeLessThan(ground - 8);
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);

  await expect(game).toHaveAttribute("data-status", "over", { timeout: 20_000 });
  await expect(page.getByRole("status").filter({ hasText: /Oyun bitti\. Skor: \d+/ })).toBeAttached();
  await page.waitForTimeout(500);
  await page.keyboard.press("Space");
  await expect(game).toHaveAttribute("data-status", "playing");
});

test("şerit görünmezken veya bir form alanındayken boşluk oyunu başlatmaz", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Space");
  await expect(strip(page)).toHaveAttribute("data-status", "idle");

  await page.goto("/games");
  await strip(page).scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const input = document.createElement("input");
    document.querySelector("footer")!.append(input);
    input.focus();
  });
  await page.keyboard.press("Space");
  await expect(strip(page)).toHaveAttribute("data-status", "idle");
});

test.describe("dokunmatik", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("dokununca başlar ve zıplar", async ({ page }) => {
    await page.goto("/events");
    const game = strip(page);
    await game.scrollIntoViewIfNeeded();
    await game.tap();
    await expect(game).toHaveAttribute("data-status", "playing");
    const dino = game.locator("[data-dino]");
    const ground = (await dino.boundingBox())!.y;
    await game.tap();
    await expect.poll(async () => (await dino.boundingBox())!.y).toBeLessThan(ground - 8);
  });
});
