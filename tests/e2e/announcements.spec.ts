import { expect, test } from "@playwright/test";
import { eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("herkese açık duyuru etkinlik sayfasında; katılımcı duyurusu yayınlanınca katılımcının bildirimlerine düşer", async ({ page }) => {
  await page.goto("/events/kis-game-jam-2026");
  await expect(page.getByRole("heading", { name: "Duyurular" })).toHaveCount(0);
  expect(await page.content()).not.toContain("Tema açıklama yayını");

  const eventId = await eventIdBySlug("kis-game-jam-2026");
  await login(page, "organizator.ayse@kamp.test");
  await page.goto(`/admin/events/${eventId}/announcements`);
  for (const [title, audience, body] of [["Kapı açılış saati", "PUBLIC", "Kapılar 09:00'da açılıyor."], ["Pizza molası", "PARTICIPANTS", "Saat 20:00'de giriş katında pizza dağıtılacak."]]) {
    await page.goto(`/admin/events/${eventId}/announcements`);
    await page.getByLabel("Başlık").first().fill(title);
    await page.getByLabel("Hedef kitle").first().selectOption(audience);
    await page.getByLabel("Metin").first().fill(body);
    await page.getByRole("button", { name: "Duyuru oluştur" }).click();
    await expect(visible(page, "Duyuru kaydedildi.")).toBeVisible();
    const item = page.locator("li", { hasText: title }).filter({ visible: true }).first();
    await item.getByRole("button", { name: "Şimdi yayınla" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Gönderilen e-posta geri alınamaz");
    await page.getByRole("alertdialog").getByRole("button", { name: "Şimdi yayınla" }).click();
    await expect(item.getByText("Yayında")).toBeVisible();
  }
  await page.goto("/events/kis-game-jam-2026");
  const news = page.getByRole("region", { name: "Duyurular" }).filter({ visible: true }).first();
  await expect(news).toContainText("Kapı açılış saati");
  await expect(news).not.toContainText("Pizza molası");

  await page.context().clearCookies();
  await login(page, "katilimci3@kamp.test");
  await expect(page.getByRole("navigation", { name: "Ana menü" }).getByRole("link", { name: /Bildirimler/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Bildirimler, \d+ okunmamış/ }).click();
  const box = page.getByRole("dialog", { name: "Bildirimler" });
  const pizza = box.getByRole("listitem").filter({ hasText: "Pizza molası" });
  await pizza.getByRole("button", { name: "Okundu" }).click();
  await expect(pizza.getByRole("button", { name: "Okundu" })).toHaveCount(0);
  await box.getByRole("link", { name: "Tümünü gör" }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(box).toHaveCount(0);
  await expect(visible(page, /Pizza molası/)).toBeVisible();
  await page.getByRole("button", { name: "Tümünü okundu işaretle" }).filter({ visible: true }).first().click();
  await expect(visible(page, "Okunmamış bildirim yok.")).toBeVisible();

  await page.context().clearCookies();
  await login(page, "egitmen.deniz@kamp.test");
  await page.goto("/notifications");
  expect(await page.content()).not.toContain("Pizza molası");
});
