import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, eventIdBySlug, login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);

test("arşiv etkinliği ziyaretçiye oyunları, ödülleri, jüriyi ve sponsorları gösterir; oyunlar türe göre süzülür, harici oyun kendi sayfasına bağlanır", async ({ page }) => {
  await page.goto("/events/oyun-gelistirme-kampi-2025");
  const main = page.getByRole("main");
  for (const text of ["Birincilik", "İkincilik", "Üçüncülük", "Halkın favorisi", "Zaman Durduğunda", "Ece Jüri", "Lale Jüri", "Ege Kod Atölyesi (demo)"]) await expect(main.getByText(text).first()).toBeVisible();

  await page.goto("/games?genre=Bulmaca");
  await expect(page.getByRole("main").getByText("Gölge Geçidi").first()).toBeVisible();
  await expect(page.getByRole("main").getByText("Köprü Ustası")).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: /Gölge Geçidi/ }).first().click();
  const open = page.getByRole("link", { name: "Oyunun sayfasını aç" }).filter({ visible: true });
  await expect(open).toHaveAttribute("href", "https://example.com/itch-io/golge-gecidi");
  await expect(open).toHaveAttribute("rel", /noopener/);
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("katılımcı eğitim takviminde ay değiştirir ve başka cihazdaki oturumunu kapatır", async ({ page, browser }) => {
  await login(page, "katilimci1@kamp.test");
  await page.goto("/trainings");
  const calendar = page.getByRole("region", { name: /\d{4}$/ });
  await expect(calendar).toBeVisible();
  const month = await calendar.getByRole("heading").innerText();
  await calendar.getByRole("link", { name: "Sonraki ay" }).click();
  await expect(page.getByRole("region", { name: /\d{4}$/ }).getByRole("heading")).not.toHaveText(month);

  const other = await browser.newPage();
  await login(other, "katilimci1@kamp.test");
  await page.goto("/profile");
  await page.getByRole("button", { name: "Diğer tüm oturumları kapat" }).click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button").last().click();
  // Onay penceresi açıkken arka plan erişilebilirlik ağacından çıkar; önce pencerenin kapandığını, sonra düğmenin kalktığını bekle.
  await expect(page.getByRole("alertdialog").or(page.getByRole("dialog"))).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Açık oturumlar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Diğer tüm oturumları kapat" })).toHaveCount(0);
  await other.goto("/dashboard");
  await expect(other).toHaveURL(/\/login/);
  await other.close();
});

test("eğitimi süren etkinliğin sayfası aşamasını yazar; takım, oyun ve galeri göstermez", async ({ page }) => {
  await page.goto("/events/kis-game-jam-2026");
  const main = page.getByRole("main");
  await expect(main.getByText("Eğitimler sürüyor").first()).toBeVisible();
  await expect(main.getByRole("heading", { name: "Program" })).toBeVisible();
  for (const name of ["Galeri", "Takımlar", "Oyunlar", "Sonuçlar ve ödüller"]) await expect(main.getByRole("heading", { name, exact: true })).toHaveCount(0);
});

test("denetim kaydını yalnızca sistem yöneticisi görür", async ({ page, browser }) => {
  await login(page, ADMIN_EMAIL);
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { name: "Denetim kaydı" })).toBeVisible();
  const organizer = await browser.newPage();
  await login(organizer, "organizator.ayse@kamp.test");
  await organizer.goto("/admin/audit");
  await expect(organizer.getByRole("heading", { name: "Denetim kaydı" })).toHaveCount(0);
  await organizer.close();
});

test("organizatör, daha önce reddedilmiş adayın başvurusunu aday listesinde görür", async ({ page }) => {
  await login(page, "organizator.ayse@kamp.test");
  await page.goto("/admin/events/" + (await eventIdBySlug("oyun-gelistirme-kampi-2027")) + "/applications");
  await expect(page.getByText("Yusuf Aday").first()).toBeVisible();
});
