import { expect, test } from "@playwright/test";
import { eventIdBySlug, login, resetRateLimits, testDbQuery } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("katılımcı Belgelerim'de sertifikasını görür, PDF indirir; genel doğrulama geçerli ve iptal durumunu gösterir", async ({ page }) => {
  await login(page, "katilimci3@kamp.test");
  await page.goto("/certificates");
  await expect(visible(page, "Katılım Belgesi")).toBeVisible();
  await expect(visible(page, "Başarı Belgesi · Birincilik")).toBeVisible();
  const pdfHref = await page.getByRole("link", { name: "PDF indir" }).first().getAttribute("href");
  const pdf = await page.request.get(pdfHref!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  await page.goto((await page.getByRole("link", { name: "Doğrulama sayfası" }).first().getAttribute("href"))!);
  await expect(visible(page, /Bu belge geçerlidir/)).toBeVisible();

  const [revoked] = await testDbQuery<{ number: string }>(`SELECT number FROM certificates WHERE status = 'REVOKED' LIMIT 1`);
  await page.goto("/verify");
  await page.getByLabel("Belge numarası veya doğrulama kodu").fill(revoked.number.toLowerCase());
  await page.getByRole("button", { name: "Doğrula" }).click();
  await expect(visible(page, /iptal edilmiştir/)).toBeVisible();
  await expect(visible(page, /hatalı ad yazımı/)).toBeVisible();

  await page.goto("/verify/BAUN-2000-999999");
  await expect(visible(page, /kayıtlı bir belge bulunamadı/)).toBeVisible();
});

test("başkasının sertifika PDF'i indirilemez", async ({ page }) => {
  const [cert] = await testDbQuery<{ id: string }>(`SELECT c.id FROM certificates c JOIN users u ON u.id = c."userId" WHERE u.email = 'katilimci3@kamp.test' LIMIT 1`);
  await login(page, "katilimci1@kamp.test");
  expect((await page.request.get(`/certificates/${cert.id}/pdf`)).status()).toBe(404);
});

test("organizatör önerilen şablonları ekler ve hak sahiplerine katılım belgesi verir", async ({ page }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  try {
    await login(page, "organizator.ayse@kamp.test");
    await page.goto(`/admin/events/${eventId}/certificates`);
    await page.getByRole("button", { name: "Önerilen şablonları ekle" }).click();
    await expect(page.getByLabel("Belge başlığı").filter({ visible: true }).first()).toHaveValue("Katılım Belgesi");
    await page.getByRole("button", { name: /Hak sahiplerine ver \(\d+\)/ }).filter({ visible: true }).first().click();
    const table = page.getByRole("region", { name: /Verilen belgeler/ });
    await expect(table.getByText("Geçerli").first()).toBeVisible();
    await expect(table.getByText(/BAUN-2026-/).first()).toBeVisible();
  } finally {
    await testDbQuery(`DELETE FROM notifications WHERE "dedupeKey" LIKE 'n:certificate-issued:%' AND "userId" IN (SELECT "userId" FROM certificates WHERE "eventId" = $1)`, [eventId]);
    await testDbQuery(`DELETE FROM email_outbox WHERE "dedupeKey" LIKE 'certificate-issued:%' AND "dedupeKey" IN (SELECT 'certificate-issued:' || id FROM certificates WHERE "eventId" = $1)`, [eventId]);
    await testDbQuery(`DELETE FROM certificates WHERE "eventId" = $1`, [eventId]);
    await testDbQuery(`DELETE FROM certificate_templates WHERE "eventId" = $1`, [eventId]);
  }
});
