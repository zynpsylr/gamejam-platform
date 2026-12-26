import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);

test("organizatör etkinlik raporunu grafiklerle görür, CSV ve PDF indirir; başka etkinliğin raporu 404", async ({ page }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  await login(page, "organizator.ayse@kamp.test");
  await page.goto(`/admin/events/${eventId}/reports`);
  await expect(page.getByRole("figure", { name: "Başvuru durumu" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Bütçe" })).toContainText("Kategoriye göre gider");
  const csv = await page.request.get(`/admin/events/${eventId}/reports/export`);
  expect(csv.status()).toBe(200);
  const text = await csv.text();
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain("Bölüm;Gösterge;Değer");
  await expect(page.getByRole("link", { name: /Excel indir/ }).first()).toHaveAttribute("href", /format=xlsx/);
  const xlsx = await page.request.get(`/admin/events/${eventId}/reports/export?format=xlsx`);
  expect(xlsx.headers()["content-type"]).toContain("spreadsheetml.sheet");
  expect((await xlsx.body()).subarray(0, 2).toString()).toBe("PK");
  const pdf = await page.request.get(`/admin/events/${eventId}/reports/pdf`);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const archivedId = await eventIdBySlug("oyun-gelistirme-kampi-2025");
  expect((await page.request.get(`/admin/events/${archivedId}/reports/export`)).status()).toBe(404);
});

test("sistem yöneticisi yıllık karşılaştırmayı ve genel bakıştaki süreç özetini görür", async ({ page }) => {
  await login(page, ADMIN_EMAIL);
  await page.goto("/admin");
  await expect(page.getByRole("region", { name: "Süreç özeti" })).toContainText("Ayrıntılı rapor");
  await page.goto("/admin/reports");
  const table = page.getByRole("table", { name: "Etkinliklere göre karşılaştırma tablosu" });
  await expect(table).toContainText("Oyun Geliştirme Kampı 2025");
  await expect(table).toContainText("Kış Game Jam 2026");
  await page.getByLabel("İlk yıl").fill("2026");
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expect(page).toHaveURL(/from=2026/);
  await expect(table).not.toContainText("Oyun Geliştirme Kampı 2025");
  await expect(table).toContainText("Kış Game Jam 2026");
});
