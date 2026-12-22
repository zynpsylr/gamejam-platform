import { expect, test } from "@playwright/test";
import { eventIdBySlug, login, resetRateLimits, testDbQuery } from "./helpers";

test.beforeEach(resetRateLimits);
const visible = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test("yayınlanmış sonuçlar: ödül ve halkın favorisi etkinlik ve oyun sayfasında", async ({ page }) => {
  await page.goto("/events/oyun-gelistirme-kampi-2025");
  const results = page.getByRole("region", { name: "Sonuçlar ve ödüller" }).filter({ visible: true }).first();
  await expect(results).toContainText("Birincilik");
  await expect(results).toContainText("Halkın favorisi");
  await expect(results).toContainText("2 oy");
  await page.goto((await results.getByRole("link", { name: "Kum Saati Feneri" }).first().getAttribute("href"))!);
  await expect(visible(page, "Ödüller ve halk oylaması")).toBeVisible();
  await expect(visible(page, "Halk oylaması sona erdi.")).toBeVisible();
});

test("organizatör ölçüt ve atama yapar; jüri taslak kaydedip onaylar; onaydan sonra puan değişmez", async ({ page }) => {
  const eventId = await eventIdBySlug("kis-game-jam-2026");
  const [original] = await testDbQuery<{ juryStartsAt: Date; juryEndsAt: Date }>('SELECT "juryStartsAt", "juryEndsAt" FROM events WHERE id = $1', [eventId]);
  const [team] = await testDbQuery<{ id: string }>(`SELECT id FROM teams WHERE "eventId" = $1 AND number = 1`, [eventId]);
  const [game] = await testDbQuery<{ id: string }>(`INSERT INTO games (id, "eventId", "teamId", title, "updatedAt") VALUES (gen_random_uuid(), $1, $2, 'Fener Avcısı', now()) ON CONFLICT ("teamId") DO UPDATE SET title = 'Fener Avcısı' RETURNING id`, [eventId, team.id]);
  const [version] = await testDbQuery<{ id: string }>(`INSERT INTO game_versions (id, "gameId", number, "entryPath", "fileCount", "totalBytes", "archiveBytes", checksum) VALUES (gen_random_uuid(), $1, 1, 'index.html', 1, 1, 1, 'e2e') RETURNING id`, [game.id]);
  await testDbQuery(`UPDATE games SET "finalVersionId" = $2, "submittedAt" = now() - interval '1 day' WHERE id = $1`, [game.id, version.id]);
  await testDbQuery(`UPDATE events SET "juryStartsAt" = now() - interval '1 hour', "juryEndsAt" = now() + interval '1 day' WHERE id = $1`, [eventId]);
  try {
    await login(page, "organizator.ayse@kamp.test");
    await page.goto(`/admin/events/${eventId}/jury`);
    await page.getByRole("button", { name: "Önerilen 5 ölçütü ekle" }).filter({ visible: true }).first().click();
    await expect(page.getByLabel("Ölçüt", { exact: true }).filter({ visible: true }).first()).toHaveValue("Eğlence ve oynanış");
    await page.getByRole("button", { name: "Tüm jüriyi tüm oyunlara ata" }).filter({ visible: true }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Tüm jüriyi tüm oyunlara ata" }).click();
    await expect(visible(page, "Atandı")).toBeVisible();

    await page.context().clearCookies();
    await login(page, "juri.ece@kamp.test");
    await page.goto("/jury");
    await page.goto((await page.getByRole("link", { name: "Fener Avcısı" }).filter({ visible: true }).first().getAttribute("href"))!);
    // Oyun çerçevesi ve sayfa akışı bitmeden ilk kayıt bazen mesajsız kalıyordu (bkz. docs/TEST_REPORT.md).
    await page.waitForLoadState("networkidle");
    const scores = page.getByRole("spinbutton").filter({ visible: true });
    await scores.first().fill("7");
    await page.getByRole("button", { name: "Taslağı kaydet" }).click();
    await expect(visible(page, "Taslak kaydedildi.")).toBeVisible();
    await page.getByRole("button", { name: "Onayla ve gönder" }).click();
    await expect(visible(page, /tüm ölçütlere geçerli puan/)).toBeVisible();
    for (let i = 0; i < 5; i++) await scores.nth(i).fill(String(6 + (i % 3)));
    await page.getByRole("button", { name: "Onayla ve gönder" }).click();
    await expect(visible(page, /Onaylandı/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Onayla ve gönder" })).toHaveCount(0);

    await page.context().clearCookies();
    await login(page, "organizator.ayse@kamp.test");
    await page.goto(`/admin/events/${eventId}/jury`);
    const ranking = page.getByRole("region", { name: /Hesaplanan sıralama/ }).filter({ visible: true }).first();
    await expect(ranking.getByRole("row", { name: /Fener Avcısı/ })).toContainText("1");
  } finally {
    await testDbQuery(`UPDATE events SET "juryStartsAt" = $2, "juryEndsAt" = $3 WHERE id = $1`, [eventId, original.juryStartsAt, original.juryEndsAt]);
  }
});
