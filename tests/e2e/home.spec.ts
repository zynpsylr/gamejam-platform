import { expect, test } from "@playwright/test";

/*
 * Ana sayfa, sentetik seed verisiyle: başvurusu açık "Oyun Geliştirme Kampı 2027" öne çıkar,
 * eğitimdeki "Kış Game Jam 2026" diğer etkinliklerde, arşivlenmiş 2025 kampı geçmiş etkinliklerde görünür.
 */
test.describe("ana sayfa", () => {
  test("öne çıkan etkinlik, başvuru durumu ve geri sayım veritabanından gelir", async ({ page }) => {
    await page.goto("/");
    const hero = page.getByRole("heading", { level: 1 });
    await expect(hero).toContainText("Oyun Geliştirme Kampı");
    await expect(hero).toContainText("2027");
    await expect(page.getByText("Başvurular açık").first()).toBeVisible();

    const apply = page.getByRole("link", { name: "Başvuru Yap" });
    await expect(apply).toHaveAttribute("href", "/events/oyun-gelistirme-kampi-2027/apply");
    await expect(page.locator("#hero-cta-note:visible")).toContainText("Son başvuru");

    const countdown = page.getByRole("region", { name: "Geri sayım" });
    await expect(countdown.getByRole("heading", { name: "Başvuruların kapanmasına" })).toBeVisible();
    await expect(countdown.getByRole("listitem").first()).toHaveText(/^\d{2,}gün$/);
  });

  test("Etkinliği İncele hakkında bölümüne götürür; tarih, konum ve kontenjanlar gösterilir", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Etkinliği İncele" }).click();
    await expect(page).toHaveURL(/#etkinlik-hakkinda$/);
    const about = page.getByRole("region", { name: "Etkinlik hakkında" });
    await expect(about).toContainText("Balıkesir Üniversitesi Çağış Yerleşkesi");
    await expect(about).toContainText("Programcı kontenjanı");
    await expect(about).toContainText("30");
    await expect(about).toContainText("15");
  });

  test("aşama haritası mevcut aşamayı işaretler", async ({ page }) => {
    await page.goto("/");
    const current = page.getByRole("region", { name: "Etkinlik aşamaları" }).locator('[aria-current="step"]');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText("Başvuru");
  });

  test("ekipte yalnızca izinli kişiler, kişisel veri olmadan; jüri gösterilmez", async ({ page }) => {
    await page.goto("/");
    const team = page.getByRole("region", { name: "Eğitmenler ve organizasyon ekibi" });
    await expect(team.getByRole("heading", { name: "Ayşe Organizatör" })).toBeVisible();
    await expect(team.getByRole("heading", { name: "Deniz Eğitmen" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Ece Jüri");
    await expect(page.locator("main")).not.toContainText("@kamp.test");
  });

  test("diğer, geçmiş etkinlikler ve SSS; oyun vitrini yalnızca yayınlanmış oyunu, sponsor bölümü sahte kayıt içermez", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Devam eden ve yaklaşan etkinlikler" })).toContainText("Kış Game Jam 2026");
    await expect(page.getByRole("region", { name: "Geçmiş etkinlikler", exact: true })).toContainText("Oyun Geliştirme Kampı 2025");
    // Oyun vitrini veritabanındaki yayın onaylı oyunu gösterir (seed: arşivlenmiş 2025 kampının demo oyunu); sponsor modülü henüz yok.
    const games = page.getByRole("region", { name: "Geçmiş etkinliklerden oyunlar" });
    await expect(games.getByRole("link", { name: /Kum Saati Feneri/ })).toHaveCount(1);
    await expect(games.getByRole("link", { name: "Arşivdeki tüm oyunlar" })).toHaveAttribute("href", "/games");
    const sponsors = page.getByRole("region", { name: "Sponsorlar ve destekçiler" });
    await expect(sponsors.getByRole("img")).toHaveCount(0);

    const faq = page.getByRole("region", { name: "Sıkça sorulan sorular" });
    const question = faq.getByRole("button", { name: "Kimler başvurabilir?" });
    await expect(question).toHaveAttribute("aria-expanded", "false");
    await question.click();
    await expect(question).toHaveAttribute("aria-expanded", "true");
    await expect(faq.getByText("kayıtlı öğrenciler başvurabilir").filter({ visible: true })).toBeVisible();
  });

  test("etkinlik teması yalnızca kendi kapsayıcısına uygulanır", async ({ page }) => {
    await page.goto("/");
    const rootPrimary = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--primary").trim());
    const pastCardPrimary = await page
      .getByRole("region", { name: "Geçmiş etkinlikler", exact: true })
      .locator(".event-theme")
      .first()
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--primary").trim());
    expect(rootPrimary.toLowerCase()).toBe("#12dde3");
    expect(pastCardPrimary.toUpperCase()).toBe("#FF8A3D");
  });
});

test.describe("ana sayfa mobil", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("yatay taşma yok, hero ve geri sayım görünür", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("region", { name: "Geri sayım" })).toBeVisible();
    await expect(page.locator("#main .camp-hero-note")).toHaveCSS("opacity", "1");
    await page.screenshot({ path: testInfo.outputPath("home-mobile.png") });
  });
});

test("hero görseli yüklenir ve beş aşamalı yol haritası gösterilir", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  // Akışla gelen içerik önce #main dışında gizli bir kopyada durur, hydration bitene kadar ikisi birlikte bulunabilir.
  const scene = page.locator("#main .camp-hero .camp-scene-image");
  await expect(scene).toHaveCount(1);
  await expect(scene).toBeVisible();
  await expect.poll(() => scene.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const journey = page.getByRole("region", { name: "Etkinlik aşamaları" });
  await expect(journey.getByRole("listitem")).toHaveCount(5);
  await expect(journey).toContainText("Takım Oluşturma");
  await expect(page.locator("#main .camp-hero-meta")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: testInfo.outputPath("home-desktop.png") });
  await page.getByRole("link", { name: "Etkinliği İncele" }).click();
  await expect(page.getByRole("region", { name: "Etkinlik hakkında" })).toBeInViewport();
  for (const section of await page.locator("[data-reveal]").all()) {
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveCSS("opacity", "1");
  }
  await page.locator(".camp-hero").scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("home-full-page.png"), fullPage: true });
});

test("hareket azaltma tercihinde sahne ve bölüm içeriği hareketsiz ve erişilebilir kalır", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  expect(await title.evaluate(el => getComputedStyle(el).animationName)).toBe("none");
  const about = page.getByRole("region", { name: "Etkinlik hakkında" });
  await about.scrollIntoViewIfNeeded();
  expect(await page.locator("#main .camp-scene-image").evaluate(el => getComputedStyle(el).transform)).toBe("none");
  await expect(about).toBeVisible();
});

test("SSS: görsel ile soru kutuları aynı üst ve alt çizgide", async ({ page }) => {
  for (const width of [1596, 1280, 1024, 820]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const desk = page.locator(".camp-desk").filter({ visible: true }).first();
    const list = page.locator(".camp-faq-layout > div").filter({ visible: true }).nth(1).locator("> div");
    await expect(async () => {
      const [a, b] = [(await desk.boundingBox())!, (await list.boundingBox())!];
      expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
      expect(a.x + a.width).toBeLessThan(b.x);
      expect(Math.abs(a.y + a.height - (b.y + b.height))).toBeLessThanOrEqual(1);
    }).toPass({ timeout: 5000 });
  }
});
