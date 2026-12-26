import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, login } from "./helpers";

test.describe("public layout", () => {
  test("aktif sayfa işaretlenir; Etkinlikler, Oyunlar ve Galeri bağlantıdır", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Ana menü" });
    await expect(nav.getByRole("link", { name: "Ana Sayfa" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Etkinlikler" }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(nav.getByRole("link", { name: "Etkinlikler" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Oyunlar" }).click();
    await expect(page).toHaveURL(/\/games$/);
    await expect(nav.getByRole("link", { name: "Oyunlar" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Galeri" }).click();
    await expect(page).toHaveURL(/\/gallery$/);
    await expect(nav.getByRole("link", { name: "Galeri" })).toHaveAttribute("aria-current", "page");
  });

  test("varsayılan tema koyudur; seçilen tema yeniden yüklemede korunur", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.getByRole("button", { name: "Tema seç" }).click();
    await page.getByRole("menuitem", { name: "Açık" }).click();
    await expect(page.locator("html")).toHaveClass(/\blight\b/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/\blight\b/);
  });

  test("paneller açık temayla başlar; paneldeki seçim siteyi etkilemez", async ({ page }) => {
    await login(page, ADMIN_EMAIL);
    const html = page.locator("html");
    for (const path of ["/dashboard", "/admin"]) {
      await page.goto(path);
      await expect(html).toHaveClass(/\blight\b/);
    }
    await page.goto("/");
    await expect(html).toHaveClass(/\bdark\b/);
    // Tam yenileme olmadan geçişte de tema alanla birlikte değişir.
    await page.getByRole("banner").getByRole("button", { name: "Kullanıcı menüsü" }).click();
    await page.getByRole("menuitem", { name: "Yönetim paneli" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(html).toHaveClass(/\blight\b/);
    await page.getByRole("button", { name: "Tema seç" }).click();
    await page.getByRole("menuitem", { name: "Koyu" }).click();
    await expect(html).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
  });

  test("ziyaretçi Giriş Yap görür; giriş yapan kullanıcı profil menüsü ve panel bağlantısı görür", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Giriş Yap" })).toBeVisible();

    await login(page, ADMIN_EMAIL);
    await page.goto("/");
    const banner = page.getByRole("banner");
    await expect(banner.getByRole("link", { name: "Giriş Yap" })).toHaveCount(0);
    await banner.getByRole("button", { name: "Kullanıcı menüsü" }).click();
    await expect(page.getByRole("menuitem", { name: "Panelim" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Yönetim paneli" })).toBeVisible();
  });

  test("footer yılı dinamik, iletişim bilgisi yalnızca etkinlik ayarından gelir", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText(`© ${new Date().getFullYear()}`);
    await expect(footer.getByRole("link", { name: "kamp@example.edu.tr" })).toBeVisible();
  });
});

test.describe("mobil", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hamburger menü açılır; oturuma göre hesap alanı değişir", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Ana menü" })).toBeHidden();
    await page.getByRole("button", { name: "Menüyü aç" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("link", { name: "Ana Sayfa", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(sheet.getByRole("link", { name: "Giriş Yap" })).toBeVisible();
    await sheet.getByRole("button", { name: "Menüyü kapat" }).click();
    await expect(sheet).toBeHidden();

    await login(page, "egitmen.deniz@kamp.test");
    await page.goto("/");
    await page.getByRole("button", { name: "Menüyü aç" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Panelim" })).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Yönetim paneli" })).toHaveCount(0);
  });
});
