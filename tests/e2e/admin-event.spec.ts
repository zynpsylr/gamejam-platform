import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, login } from "./helpers";

test("sistem yöneticisi etkinlik oluşturur, tarihlerini girer ve yayınlar", async ({ page }) => {
  await login(page, ADMIN_EMAIL);
  await page.goto("/admin/events/new");
  await page.getByLabel("Etkinlik adı").fill("Bahar Game Jam");
  await page.getByLabel("Yıl").fill("2027");
  await page.getByRole("button", { name: "Etkinliği oluştur" }).click();

  await expect(page.getByRole("heading", { name: "Bahar Game Jam" })).toBeVisible();
  await expect(page.getByText("Taslak").first()).toBeVisible();

  // Tarihler girilmeden yayınlama reddedilir.
  await page.getByRole("button", { name: "Yayınla" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Yayınla" }).click();
  await expect(page.getByText("Yayınlamak için tüm tarihler girilmeli.").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Vazgeç" }).click();

  await page.getByRole("tab", { name: "Tarihler" }).click();
  await page.getByLabel("Başvuru açılışı").fill("2027-03-01T10:00");
  await page.getByLabel("Başvuru kapanışı").fill("2027-03-20T23:59");
  await page.getByLabel("Etkinlik başlangıcı").fill("2027-04-01T09:00");
  await page.getByLabel("Etkinlik bitişi").fill("2027-04-03T18:00");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByText("Tarihler kaydedildi.").filter({ visible: true })).toBeVisible();

  await page.getByRole("tab", { name: "Durum" }).click();
  await page.getByRole("button", { name: "Yayınla" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Yayınla" }).click();
  await expect(page.getByText("Yayın durumu güncellendi.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Yayın durumu değişti").filter({ visible: true })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Bahar Game Jam" })).toBeVisible();
});

test("sistem yöneticisi kullanıcı oluşturur ve pasifleştirir", async ({ page }) => {
  await login(page, ADMIN_EMAIL);
  await page.goto("/admin/users/new");
  await page.getByLabel("Ad soyad").fill("Selin Yardımcı");
  await page.getByLabel("E-posta").fill("selin@kamp.test");
  await page.getByRole("button", { name: "Kullanıcı oluştur" }).click();
  await expect(page.getByText("SMTP yapılandırılmadığı için e-posta gönderilmedi").filter({ visible: true })).toBeVisible();

  await page.getByRole("link", { name: "Kullanıcıyı görüntüle" }).click();
  await expect(page.getByText("Aktivasyon bekliyor").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Pasifleştir" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Pasifleştir" }).click();
  await expect(page.getByText("Kullanıcı pasifleştirildi ve oturumları kapatıldı.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Pasif", { exact: true }).filter({ visible: true })).toBeVisible();
});
