import { expect, test } from "@playwright/test";
import { eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("herkese açık duyuru etkinlik sayfasında; katılımcı duyurusu yayınlanınca katılımcının bildirimlerine düşer", async ({ page }) => {
  await page.goto("/events/kis-game-jam-2026");
  await expect(page.getByRole("region", { name: "Duyurular" }).filter({ visible: true }).first()).toContainText("Game Jam salonu belli oldu");
  expect(await page.content()).not.toContain("Tema açıklama yayını");

  const eventId = await eventIdBySlug("kis-game-jam-2026");
  await login(page, "organizator.ayse@kamp.test");
  await page.goto(`/admin/events/${eventId}/announcements`);
  await page.getByLabel("Başlık").first().fill("Pizza molası");
  await page.getByLabel("Hedef kitle").first().selectOption({ label: "Katılımcılar" });
  await page.getByLabel("Metin").first().fill("Saat 20:00'de giriş katında pizza dağıtılacak.");
  await page.getByRole("button", { name: "Duyuru oluştur" }).click();
  await expect(visible(page, "Duyuru kaydedildi.")).toBeVisible();
  const item = page.locator("li", { hasText: "Pizza molası" }).filter({ visible: true }).first();
  await item.getByRole("button", { name: "Şimdi yayınla" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Gönderilen e-posta geri alınamaz");
  await page.getByRole("alertdialog").getByRole("button", { name: "Şimdi yayınla" }).click();
  await expect(item.getByText("Yayında")).toBeVisible();

  await page.context().clearCookies();
  await login(page, "katilimci3@kamp.test");
  await expect(page.getByRole("link", { name: /Bildirimler \(\d+\)/ }).filter({ visible: true }).first()).toBeVisible();
  await page.goto("/notifications");
  await expect(visible(page, /Pizza molası/)).toBeVisible();
  await page.getByRole("button", { name: "Tümünü okundu işaretle" }).filter({ visible: true }).first().click();
  await expect(visible(page, "Okunmamış bildirim yok.")).toBeVisible();

  await page.context().clearCookies();
  await login(page, "egitmen.deniz@kamp.test");
  await page.goto("/notifications");
  expect(await page.content()).not.toContain("Pizza molası");
});
