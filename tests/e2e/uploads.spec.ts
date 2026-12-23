import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);
const image = (background: string) => sharp({ create: { width: 640, height: 360, channels: 3, background } }).png().toBuffer();
const anonymousStatus = async (browser: Browser, url: string) => {
  const context = await browser.newContext();
  try { return (await context.request.get(url)).status(); } finally { await context.close(); }
};

async function chooseImage(page: Page, label: string, background: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Görsel yükle", description: label }).filter({ visible: true }).click();
  await (await chooser).setFiles({ name: "gorsel.png", mimeType: "image/png", buffer: await image(background) });
}

test("kullanıcı profil fotoğrafını yükler ve kaldırır; fotoğraf başkasına görünmez", async ({ page, browser }) => {
  await login(page, "katilimci2@kamp.test");
  await page.goto("/profile");
  await chooseImage(page, "Profil fotoğrafı", "#ab91ff");
  await expect(page.getByText("Profil fotoğrafın güncellendi.")).toBeVisible();
  const src = (await page.getByRole("img", { name: "Profil fotoğrafı önizlemesi" }).getAttribute("src"))!;
  expect(src).toMatch(/^\/media\/uploads\//);
  expect((await page.request.get(src)).headers()["content-type"]).toBe("image/webp");
  expect(await anonymousStatus(browser, src)).toBe(404);
  await page.getByRole("button", { name: "Kaldır" }).click();
  await expect(page.getByText("Profil fotoğrafın kaldırıldı.")).toBeVisible();
  expect((await page.request.get(src)).status()).toBe(404);
});

test("organizatör etkinlik kapağını yükler; kapak ziyaretçiye açılır ve kaldırılabilir", async ({ page, browser }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  await login(page, "organizator.ayse@kamp.test");
  await page.goto(`/admin/events/${eventId}`);
  await page.getByRole("tab", { name: "Görsel tema" }).click();
  await chooseImage(page, "Kapak görseli", "#ff9f45");
  await expect(page.getByText("Görsel yüklendi.")).toBeVisible();
  const preview = page.getByRole("img", { name: "Kapak görseli önizlemesi" });
  const src = (await preview.getAttribute("src"))!;
  expect(await anonymousStatus(browser, src)).toBe(200);
  await page.getByRole("button", { name: "Kaldır" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Görsel kaldırıldı.")).toBeVisible();
  await expect(preview).toHaveCount(0);
  expect(await anonymousStatus(browser, src)).toBe(404);
});
