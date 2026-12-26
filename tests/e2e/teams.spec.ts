import { expect, test } from "@playwright/test";
import { eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);

const visibleText = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("katılımcı yalnızca kendi takımını ve takım arkadaşlarının girdilerini görür; organizatör gerekçeyle üyeyi çıkarır", async ({ page }) => {
  await login(page, "katilimci1@kamp.test");
  await page.goto("/team");
  await expect(page.getByRole("heading", { name: /Kar Fenerleri/ }).filter({ visible: true })).toBeVisible();
  await expect(visibleText(page, "Robot")).toBeVisible();
  await expect(page.getByText("Zaman", { exact: true })).toHaveCount(0);
  const href = await page.locator("section", { hasText: "Kar Fenerleri" }).getByRole("link", { name: "Takım çalışma alanı" }).filter({ visible: true }).first().getAttribute("href");

  await page.context().clearCookies();
  await login(page, "organizator.ayse@kamp.test");
  await page.goto("/admin/events/" + (await eventIdBySlug("kis-game-jam-2026")) + "/teams");
  await expect(page.getByRole("heading", { name: "Takımlar (2)" }).filter({ visible: true })).toBeVisible();
  await page.getByLabel("Katılımcı").selectOption({ label: "Elif Katılımcı · Kar Fenerleri" });
  await page.getByLabel("Yeni takım").selectOption({ label: "Takımdan çıkar" });
  await page.getByLabel("Gerekçe").fill("Etkinlikten ayrıldı");
  await page.getByRole("button", { name: "Değişikliği kaydet" }).click();
  await expect(visibleText(page, "Takım üyeliği güncellendi.")).toBeVisible();
  await expect(visibleText(page, "Ayrılanlar: Elif Katılımcı (Etkinlikten ayrıldı)")).toBeVisible();

  await page.context().clearCookies();
  await login(page, "katilimci1@kamp.test");
  // Akışla gönderilen sayfada HTTP durumu 200 kalır; içerik 404 ekranıdır ve takım verisi sızmaz.
  await page.goto(href!);
  await expect(visibleText(page, "Aradığınız sayfa bulunamadı")).toBeVisible();
  await expect(page.getByText("Saat Kedileri")).toHaveCount(0);
});
