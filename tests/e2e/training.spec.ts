import { expect, test } from "@playwright/test";
import { login, resetRateLimits } from "./helpers";

test.beforeEach(resetRateLimits);

/*
 * Eğitim kampı kabul senaryosu (seed verisi): eğitmen eğitimine erişir, materyal paylaşır, QR yoklama açar;
 * katılımcı QR bağlantısıyla (girişe yönlenerek) yoklamaya katılır ve ikinci denemede mükerrer yoklama reddedilir.
 */
test("eğitmen QR yoklama açar, katılımcı bağlantıyla yoklamaya katılır", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await login(page, "egitmen.deniz@kamp.test");
  await page.goto("/trainings");
  // Akış (PPR) sırasında düğüm değişebildiği için bağlantıya tıklamak yerine adresine gidilir.
  const href = await page.getByRole("link", { name: "Piksel sanat ve animasyon" }).filter({ visible: true }).first().getAttribute("href");
  await page.goto(href!);
  await expect(page.getByRole("heading", { name: "Piksel sanat ve animasyon" })).toBeVisible();

  await page.getByLabel("Materyal adı").fill("Renk paleti");
  await page.getByLabel("Bağlantı (https)").fill("https://example.com/palet.pdf");
  await page.getByRole("button", { name: "Materyal ekle" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("link", { name: "Renk paleti" })).toBeVisible();

  await page.getByLabel("Materyal adı").fill("Ders notu");
  await page.getByLabel("Bağlantı (https)").fill("");
  await page.getByLabel("Dosya", { exact: true }).setInputFiles({ name: "ders-notu.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 ders") });
  await page.getByRole("button", { name: "Materyal ekle" }).filter({ visible: true }).first().click();
  const fileLink = page.getByRole("link", { name: "Ders notu" });
  await expect(fileLink).toBeVisible();
  const fileHref = (await fileLink.getAttribute("href"))!;
  const download = await page.request.get(fileHref);
  expect(download.headers()["content-disposition"]).toContain("attachment");
  expect(await download.text()).toBe("%PDF-1.4 ders");

  await page.getByRole("link", { name: "Yoklama", exact: true }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Oturum ekle" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Yoklama oturumu oluşturuldu.").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "QR yoklamayı başlat" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("img", { name: "Yoklama QR kodu" })).toBeVisible();
  const url = (await page.locator("p.break-all").textContent())!.trim();
  expect(url).toMatch(/\/attend\?t=[A-Za-z0-9_-]{43}$/);

  const context = await browser.newContext();
  const student = await context.newPage();
  await student.goto(url);
  await expect(student).toHaveURL(/\/login\?next=/);
  await student.getByLabel("E-posta").fill("katilimci1@kamp.test");
  await student.getByLabel("Şifre").fill(process.env.SEED_ADMIN_PASSWORD ?? "");
  await student.getByRole("button", { name: "Giriş yap" }).filter({ visible: true }).first().click();
  await expect(student).toHaveURL(/\/attend\?t=/);
  await student.getByRole("button", { name: "Yoklamaya katıl" }).filter({ visible: true }).first().click();
  await expect(student.getByText(/yoklaman “(geç )?katıldı” olarak alındı/).filter({ visible: true }).first()).toBeVisible();

  await student.reload();
  await student.getByRole("button", { name: "Yoklamaya katıl" }).filter({ visible: true }).first().click();
  await expect(student.getByText("Bu oturum için yoklaman zaten alındı.").filter({ visible: true }).first()).toBeVisible();

  await student.goto("/dashboard");
  await expect(student.getByRole("heading", { name: "Devam durumum" }).filter({ visible: true })).toBeVisible();
  await context.close();

  await page.reload();
  await expect(page.getByText("Katılan 1 / 4").filter({ visible: true }).first()).toBeVisible();
});

test("eğitmen yalnızca kendi hakedişini görür; organizatör süre bildirimini onaylar", async ({ page }) => {
  await login(page, "yardimci.can@kamp.test");
  await page.goto("/payments");
  await expect(page.getByRole("heading", { name: "Hakedişlerim" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Henüz hakediş yok").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Onay bekliyor").filter({ visible: true }).first()).toBeVisible();

  await page.context().clearCookies();
  await login(page, "organizator.ayse@kamp.test");
  await page.goto("/admin/events");
  await page.getByRole("link", { name: "Kış Game Jam 2026" }).first().click();
  await page.getByRole("link", { name: "Eğitmen hakedişleri" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Onay bekleyen süre bildirimleri (1)").filter({ visible: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Kararı kaydet" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Süre bildirimi değerlendirildi.").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Onay bekleyen süre bildirimleri (0)").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "₺2.250,00" }).or(page.getByRole("cell", { name: "2.250,00 ₺" })).first()).toBeVisible();
});
