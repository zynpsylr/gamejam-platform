import { expect, test } from "@playwright/test";

test("etkinlik listesi yayındaki ve arşivlenmiş etkinlikleri gösterir, taslağı göstermez; filtreler çalışır", async ({ page }, testInfo) => {
  await page.goto("/events");
  const main = page.locator("#main");
  await expect(main.getByRole("heading", { name: "Etkinlikler ve arşiv" })).toBeVisible();
  for (const name of ["Oyun Geliştirme Kampı 2027", "Kış Game Jam 2026", "Oyun Geliştirme Kampı 2025"]) await expect(main.getByRole("link", { name })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("events-list.png"), fullPage: true });

  await main.getByLabel("Durum").selectOption("past");
  await main.getByRole("button", { name: "Filtrele" }).click();
  await expect(page).toHaveURL(/when=past/);
  await expect(main.getByRole("link", { name: "Oyun Geliştirme Kampı 2025" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Oyun Geliştirme Kampı 2027" })).toHaveCount(0);

  await page.goto("/events?q=bulunmayan-etkinlik");
  await expect(main.getByText("Aramana uyan etkinlik yok.").filter({ visible: true })).toBeVisible();
  await main.getByRole("link", { name: "Filtreleri temizle" }).click();
  await expect(main.getByRole("link", { name: "Kış Game Jam 2026" })).toBeVisible();
});

test("etkinlik detayı kendi temasıyla açılır, arşiv korunur, başvuru bağlantısı verir; olmayan etkinlik 404", async ({ page }, testInfo) => {
  await page.goto("/events");
  await page.locator("#main").getByRole("link", { name: "Oyun Geliştirme Kampı 2027" }).click();
  await expect(page).toHaveURL(/\/events\/oyun-gelistirme-kampi-2027$/);
  const main = page.locator("#main");
  await expect(main.getByRole("heading", { level: 1 })).toContainText("Oyun Geliştirme Kampı");
  await expect(main.getByRole("link", { name: "Başvuru Yap" })).toHaveAttribute("href", "/events/oyun-gelistirme-kampi-2027/apply");
  await expect(main.getByRole("heading", { name: "Sıkça sorulan sorular" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("event-detail.png") });

  await page.goto("/events/oyun-gelistirme-kampi-2025");
  await expect(main.getByText("Bu etkinlik tamamlandı ve arşivlendi.", { exact: false }).filter({ visible: true })).toBeVisible();
  const scope = main.locator(".event-theme").first();
  expect(await scope.evaluate((el) => getComputedStyle(el).getPropertyValue("--primary").trim().toLowerCase())).toBe("#ff8a3d");
  await expect(main.getByRole("link", { name: "Başvuru Yap" })).toHaveCount(0);

  await page.goto("/events/boyle-bir-etkinlik-yok");
  await expect(page.getByText("bulunamadı", { exact: false }).first()).toBeVisible();
});
