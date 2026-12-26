import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, eventIdBySlug, login } from "./helpers";

test("giriş yapmamış ziyaretçi yönetim paneline giremez", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
});

test("hatalı şifrede genel hata mesajı gösterilir", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(ADMIN_EMAIL);
  await page.getByLabel("Şifre").fill("yanlis-sifre-123");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByText("E-posta veya şifre hatalı.").filter({ visible: true })).toBeVisible();
});

// Aşama 2 ana sayfası: arşivlenmiş etkinlik yalnızca "Geçmiş etkinlikler" alanında görünür (taslak kontrolü: tests/integration/home.test.ts).
test("ana sayfa yayındaki etkinlikleri öne çıkarır, arşivlenmişi geçmiş etkinliklerde gösterir", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Oyun Geliştirme Kampı 2027" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kış Game Jam 2026" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Geçmiş etkinlikler" }).getByRole("heading", { name: "Oyun Geliştirme Kampı 2025" })).toBeVisible();
});

test("organizatör yalnızca kendi etkinliğini görür, başka etkinliğin adresine erişemez", async ({ page }) => {
  await login(page, "organizator.ayse@kamp.test");
  await page.goto("/admin/events");
  await expect(page.getByRole("link", { name: "Kış Game Jam 2026" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Oyun Geliştirme Kampı 2025" })).toHaveCount(0);

  const otherId = await eventIdBySlug("oyun-gelistirme-kampi-2025");
  // Sayfa akış (streaming) ile gönderildiği için HTTP durumu 200 kalır; içerik 404 ekranıdır ve veri sızdırılmaz.
  await page.goto(`/admin/events/${otherId}`);
  await expect(page.getByText("Aradığınız sayfa bulunamadı").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Oyun Geliştirme Kampı 2025")).toHaveCount(0);
});

test("eğitmen yönetim paneline erişemez", async ({ page }) => {
  await login(page, "egitmen.deniz@kamp.test");
  await expect(page.getByText("Kış Game Jam 2026").filter({ visible: true })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText("Aradığınız sayfa bulunamadı").filter({ visible: true })).toBeVisible();
});

test("organizatör kullanıcı yönetimine erişemez", async ({ page }) => {
  await login(page, "organizator.ayse@kamp.test");
  await page.goto("/admin/users");
  await expect(page.getByText("Aradığınız sayfa bulunamadı").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Kullanıcılar" })).toHaveCount(0);
});
