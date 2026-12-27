import { expect, test } from "@playwright/test";

test("site adı sekme başlığında, üst menüde ve altbilgide görünür", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Balıkesir Game Jam");
  await expect(page.getByRole("banner").getByRole("link", { name: "Balıkesir Game Jam ana sayfa" })).toContainText("Balıkesir Game Jam");
  await expect(page.getByRole("contentinfo")).toContainText("Balıkesir Üniversitesi · Balıkesir Game Jam");
  await page.goto("/login");
  await expect(page).toHaveTitle("Giriş · Balıkesir Game Jam");
});

test("sekme ve ana ekran simgeleri sunulur", async ({ page, request }) => {
  await page.goto("/");
  for (const [selector, type] of [['link[rel="icon"][href*="favicon.ico"]', "image/x-icon"], ['link[rel="icon"][sizes="192x192"]', "image/png"], ['link[rel="apple-touch-icon"][sizes="180x180"]', "image/png"]]) {
    const href = await page.locator(selector).first().getAttribute("href");
    const response = await request.get(href!);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain(type);
  }
});

test("üst menü tablet ve küçük telefon genişliğinde taşmaz", async ({ page }) => {
  for (const width of [320, 640, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Giriş Yap" }).or(page.getByRole("button", { name: "Menüyü aç" })).filter({ visible: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}px`).toBeLessThanOrEqual(0);
    if (width >= 768) {
      const heights = await page.getByRole("navigation", { name: "Ana menü" }).getByRole("link").evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height));
      expect(new Set(heights).size, `${width}px menü tek satır`).toBe(1);
    }
  }
});
