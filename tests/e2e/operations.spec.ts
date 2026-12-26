import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { ADMIN_EMAIL, eventIdBySlug, login, resetRateLimits, testDbQuery } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("etkinlik sayfası herkese açık sponsorları tutar bilgisi olmadan gösterir", async ({ page }) => {
  await page.goto("/events/kis-game-jam-2026");
  const region = page.getByRole("region", { name: "Sponsorlar ve destekçiler" });
  await expect(region).toContainText("Kuzey Piksel Stüdyo (demo)");
  await expect(region).toContainText("Ana sponsor");
  await expect(region).not.toContainText("20.000");
});

test("organizatör gider girer, bütçe özeti güncellenir, kaydı iptal eder; sponsor logosu yüklenir", async ({ page }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  try {
    await login(page, "organizator.ayse@kamp.test");
    await page.goto(`/admin/events/${eventId}/sponsors`);
    const summary = page.getByRole("region", { name: "Bütçe özeti" });
    await expect(summary).toContainText("30.000,00");
    const records = page.getByRole("region", { name: "Gelir ve gider kayıtları" });
    await records.getByLabel("Kategori", { exact: true }).selectOption({ label: "Gider · Ödüller" });
    await records.getByLabel("Tutar (₺)", { exact: true }).fill("1.500,25");
    await records.getByLabel("Açıklama", { exact: true }).fill("E2E kupa siparişi");
    await records.getByRole("button", { name: "Kaydı ekle" }).click();
    await expect(visible(page, "Kayıt eklendi.")).toBeVisible();
    await expect(records).toContainText("E2E kupa siparişi");
    await expect(summary).toContainText("7.591,00");

    const row = page.getByRole("row").filter({ hasText: "E2E kupa siparişi" });
    await row.getByText("İptal et").click();
    await row.getByLabel("Gerekçe").fill("E2E testi iptali");
    await row.getByRole("button", { name: "Kaydı iptal et" }).click();
    await expect(summary).toContainText("6.090,75");

    const logo = await sharp({ create: { width: 200, height: 80, channels: 4, background: { r: 40, g: 80, b: 200, alpha: 1 } } }).png().toBuffer();
    const sponsorBlock = page.getByRole("region", { name: /Sponsorlar \(/ });
    await sponsorBlock.getByText("Düzenle").first().click();
    await sponsorBlock.getByLabel("Logo").first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
    await sponsorBlock.getByRole("button", { name: "Sponsoru kaydet" }).first().click();
    await expect(visible(page, "Sponsor kaydedildi.")).toBeVisible();
    const [sponsor] = await testDbQuery<{ id: string; logoKey: string }>(`SELECT id, "logoKey" FROM sponsors WHERE name = 'Kuzey Piksel Stüdyo (demo)'`);
    expect(sponsor.logoKey).toMatch(/\.webp$/);
    const res = await page.request.get(`/media/sponsors/${sponsor.id}/${sponsor.logoKey}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/webp");
  } finally {
    await testDbQuery(`DELETE FROM budget_transactions WHERE description = 'E2E kupa siparişi'`);
    await testDbQuery(`UPDATE sponsors SET "logoKey" = NULL WHERE name = 'Kuzey Piksel Stüdyo (demo)'`);
  }
});

test("organizatör ekipman tahsis edip iade alır, görev ekleyip tamamlar; takım çalışma alanını görür", async ({ page }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  try {
    await login(page, "organizator.ayse@kamp.test");
    await page.goto(`/admin/events/${eventId}/resources`);
    // Envanter ekranına yetkisi olmayan organizatöre 404 veren bağlantı gösterilmez.
    await expect(page.getByRole("link", { name: "Envanter", exact: true })).toHaveCount(0);
    await page.getByLabel("Ekipman", { exact: true }).selectOption({ label: "VR gözlüğü (2 müsait)" });
    await page.getByLabel("Adet").fill("2");
    await page.getByLabel("Not", { exact: true }).first().fill("E2E tahsis");
    await page.getByRole("button", { name: "Tahsis et" }).click();
    await expect(visible(page, "Ekipman tahsis edildi.")).toBeVisible();
    const item = page.getByRole("listitem").filter({ hasText: "E2E tahsis" });
    await item.getByRole("button", { name: "İade al" }).click();
    await expect(item).toContainText("İade alındı");

    await page.goto(`/admin/events/${eventId}/tasks`);
    await page.getByLabel("Görev", { exact: true }).first().fill("E2E sahne kurulumu");
    await page.getByLabel("Sorumlu").first().selectOption({ label: "Ayşe Organizatör" });
    await page.getByRole("button", { name: "Görev ekle" }).click();
    const task = page.getByRole("listitem").filter({ hasText: "E2E sahne kurulumu" });
    await task.getByRole("button", { name: "Tamamlandı" }).click();
    await expect(task.getByText("Tamamlandı").first()).toBeVisible();
    await expect(task.getByRole("button", { name: "Yapılacak" })).toBeVisible();
  } finally {
    await testDbQuery(`DELETE FROM equipment_allocations WHERE note = 'E2E tahsis'`);
    await testDbQuery(`DELETE FROM notifications WHERE body = 'E2E sahne kurulumu'`);
    await testDbQuery(`DELETE FROM organization_tasks WHERE title = 'E2E sahne kurulumu'`);
  }
  const [team] = await testDbQuery<{ id: string }>(`SELECT t.id FROM teams t JOIN team_members m ON m."teamId" = t.id JOIN users u ON u.id = m."userId" WHERE t."eventId" = $1 AND u.email = 'katilimci1@kamp.test' AND m."leftAt" IS NULL`, [eventId]);
  await page.context().clearCookies();
  await login(page, "katilimci1@kamp.test");
  await page.goto(`/team/${team.id}`);
  await expect(page.getByRole("region", { name: "Çalışma alanı ve ekipman" })).toContainText("Mühendislik B blok");
});

test("envanter yalnızca yetkili kişilere açık; sistem yöneticisi ekipman ekler", async ({ page }) => {
  try {
    await login(page, "organizator.ayse@kamp.test");
    await page.goto("/admin/inventory");
    await expect(visible(page, "Aradığınız sayfa bulunamadı")).toBeVisible();
    await page.context().clearCookies();
    await login(page, ADMIN_EMAIL);
    await page.goto("/admin/inventory");
    await page.getByLabel("Ekipman", { exact: true }).first().fill("E2E projeksiyon");
    await page.getByLabel("Kategori").first().fill("Görüntü");
    await page.getByLabel("Toplam adet").first().fill("1");
    await page.getByRole("button", { name: "Ekipman ekle" }).click();
    await expect(visible(page, /E2E projeksiyon/)).toBeVisible();
  } finally {
    await testDbQuery(`DELETE FROM equipment WHERE name = 'E2E projeksiyon'`);
  }
});
