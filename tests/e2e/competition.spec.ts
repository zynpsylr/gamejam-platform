import { expect, test } from "@playwright/test";
import { login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("tema açıklanmadan katılımcıya ve sayfa kaynağına gitmez; takım görev, Devlog ve destek talebi açar; eğitmen yanıtlar", async ({ page }) => {
  await login(page, "katilimci1@kamp.test");
  await page.goto("/team");
  const href = await page.locator("section", { hasText: "Kar Fenerleri" }).getByRole("link", { name: "Takım çalışma alanı" }).filter({ visible: true }).first().getAttribute("href");
  await page.goto(href!);
  await expect(visible(page, /Tema .* tarihinde açıklanacak\./)).toBeVisible();
  expect(await page.content()).not.toContain("Kayıp Işık");
  await page.goto("/events/kis-game-jam-2026");
  await expect(page.getByRole("heading", { name: "Program" }).filter({ visible: true })).toBeVisible();
  expect(await page.content()).not.toContain("Kayıp Işık");

  await page.goto(href!);
  await page.getByLabel("Görev", { exact: true }).last().fill("Bölüm sonu ekranı");
  await page.getByRole("button", { name: "Görev ekle" }).click();
  await expect(visible(page, "Görev eklendi.")).toBeVisible();
  await page.getByLabel("Başlık", { exact: true }).fill("2. gün");
  await page.getByLabel("Neler yaptınız?").fill("Işık maskesi çalışıyor, fener toplanabiliyor.");
  await page.getByRole("button", { name: "Devlog paylaş" }).click();
  await expect(visible(page, "Devlog paylaşıldı.")).toBeVisible();
  await page.getByLabel("Konu", { exact: true }).fill("Ses döngüsü");
  await page.getByLabel("Eğitmen", { exact: true }).selectOption({ label: "Deniz Eğitmen" });
  await page.getByLabel("Sorun", { exact: true }).fill("Arka plan müziği döngüde kısa bir boşluk bırakıyor.");
  await page.getByRole("button", { name: "Destek iste" }).click();
  await expect(visible(page, /Destek talebi gönderildi/)).toBeVisible();

  await page.context().clearCookies();
  await login(page, "egitmen.deniz@kamp.test");
  await page.goto("/support");
  await expect(visible(page, "Ses döngüsü")).toBeVisible();
  const item = page.locator("li").filter({ hasText: "Ses döngüsü" }).filter({ visible: true }).first();
  await item.getByLabel("Yanıt").fill("Ogg dosyasında loop noktasını ayarlayın.");
  await item.getByRole("button", { name: "Yanıtla" }).click();
  await expect(visible(page, "Yanıt eklendi.")).toBeVisible();
  await page.reload();
  await expect(page.locator("li").filter({ hasText: "Ses döngüsü" }).filter({ visible: true }).first().getByText("Yanıtlandı")).toBeVisible();
});

test("organizatör temayı görür ve süre uzatma geçmişe yazılır", async ({ page }) => {
  await login(page, "organizator.ayse@kamp.test");
  await page.goto("/admin/events");
  const eventHref = await page.getByRole("link", { name: "Kış Game Jam 2026" }).filter({ visible: true }).first().getAttribute("href");
  await page.goto(eventHref + "/competition");
  await expect(page.getByLabel("Yarışma teması")).toHaveValue("Kayıp Işık");
  await page.getByLabel("Gerekçe").fill("Sunucu bakımı nedeniyle");
  const ends = await page.getByLabel("Yeni yarışma bitişi").inputValue();
  const deadline = await page.getByLabel("Yeni teslim son tarihi").inputValue();
  const plusHour = (v: string) => { const d = new Date(v + ":00Z"); d.setUTCHours(d.getUTCHours() + 1); return d.toISOString().slice(0, 16); };
  await page.getByLabel("Yeni yarışma bitişi").fill(plusHour(ends));
  await page.getByLabel("Yeni teslim son tarihi").fill(plusHour(deadline));
  await page.getByRole("button", { name: "Süreyi uzat" }).click();
  await expect(visible(page, /Süre uzatıldı/)).toBeVisible();
  await page.reload();
  await expect(visible(page, /Süre uzatıldı · Sunucu bakımı nedeniyle/)).toBeVisible();
});
