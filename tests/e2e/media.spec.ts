import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("katılımcı fotoğraf paylaşır, organizatör onaylar; galeride beğeni ve yorum; duvar yalnızca onaylıları gösterir", async ({ page }) => {
  await page.goto("/gallery");
  await expect(page.getByRole("link", { name: /Ödül töreni akşamı/ }).filter({ visible: true }).first()).toBeVisible();
  expect(await page.content()).not.toContain("Eğitimden bir kare (onay bekliyor)");

  await login(page, "katilimci2@kamp.test");
  await page.goto("/uploads");
  await page.getByLabel("Etkinlik").selectOption({ label: "Kış Game Jam 2026" });
  const image = await sharp({ create: { width: 120, height: 90, channels: 3, background: "#33aa77" } }).png().toBuffer();
  await page.getByLabel("Fotoğraf").setInputFiles({ name: "jam.png", mimeType: "image/png", buffer: image });
  await page.getByLabel("Açıklama").fill("E2E pizza gecesi");
  await page.getByRole("button", { name: "Paylaş" }).click();
  await expect(visible(page, "İçerik yüklendi.")).toBeVisible();
  await page.reload();
  await expect(page.locator("li", { hasText: "E2E pizza gecesi" }).filter({ visible: true }).first()).toContainText("Onay bekliyor");

  await page.context().clearCookies();
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  await login(page, "organizator.ayse@kamp.test");
  await page.goto(`/admin/events/${eventId}/media`);
  const card = page.locator("li", { hasText: "E2E pizza gecesi" }).filter({ visible: true }).first();
  await card.getByRole("button", { name: "Onayla" }).click();
  await expect(page.getByRole("region", { name: /Onay bekleyenler/ }).filter({ visible: true }).first()).not.toContainText("E2E pizza gecesi");
  await expect(page.getByRole("region", { name: "Son içerikler" }).filter({ visible: true }).first().getByRole("img", { name: "E2E pizza gecesi" })).toBeVisible();

  await page.goto("/gallery");
  await page.goto((await page.getByRole("link", { name: /E2E pizza gecesi/ }).filter({ visible: true }).first().getAttribute("href"))!);
  await page.getByRole("button", { name: /Beğen · 0/ }).click();
  await expect(page.getByRole("button", { name: /Beğendin · 1/ })).toBeVisible();
  await page.getByLabel("Yorum", { exact: true }).fill("Ne güzel bir akşamdı!");
  await page.getByRole("button", { name: "Yorum yap" }).click();
  await expect(visible(page, "Ne güzel bir akşamdı!")).toBeVisible();

  await page.getByLabel("Takım", { exact: true }).selectOption({ index: 0 });
  await page.getByRole("button", { name: "Takımı etiketle" }).click();
  await expect(visible(page, "(takım)")).toBeVisible();

  await page.goto("/events/kis-game-jam-2026/wall");
  await expect(page.getByRole("img", { name: "E2E pizza gecesi" }).first()).toBeVisible();
  expect(await page.content()).not.toContain("Eğitimden bir kare (onay bekliyor)");
});
