import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, login, resetRateLimits } from "./helpers";

test.describe("demo hesaplar kutusu", () => {
  test.beforeEach(resetRateLimits);

  for (const { button, name, allowed, denied } of [
    { button: "Yönetici", name: "Demo Yönetici", allowed: "/admin/users", denied: null },
    { button: "Organizatör", name: "Ayşe Organizatör", allowed: "/admin/events", denied: "/admin/users" },
    { button: "Eğitmen", name: "Deniz Eğitmen", allowed: "/payments", denied: "/admin" },
    { button: "Yardımcı eğitmen", name: "Can Yardımcı Eğitmen", allowed: "/payments", denied: "/admin" },
    { button: "Jüri", name: "Ece Jüri", allowed: "/jury", denied: "/admin" },
    { button: "Öğrenci", name: "Elif Katılımcı", allowed: "/team", denied: "/admin" },
  ]) {
    test(`${button} rolüyle tek tıkla girilir ve yetkiler aynen geçerlidir`, async ({ page }) => {
      await page.goto("/login");
      const role = page.getByRole("button", { name: new RegExp("^" + button) });
      // Akışla gelen içerik yerine oturana kadar sayfada gizli bir kopyası bulunur; yalnızca görünene bakılır.
      const heading = page.getByText("Demo hesaplar").filter({ visible: true });
      await expect(heading).toBeVisible();
      await expect(page.getByText("Siteyi bu bölümden şifresiz deneyebilirsiniz.").filter({ visible: true })).toBeVisible();
      await expect(role).toBeHidden();
      await heading.click();
      await role.click();
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(page.getByText(name).first()).toBeVisible();
      await page.goto(allowed);
      await expect(page).toHaveURL(new RegExp(allowed + "$"));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (denied) {
        await page.goto(denied);
        await expect(page.getByText(/bulunamadı/i).first()).toBeVisible();
      }
    });
  }

  // Next.js, ayrılınan sayfayı gizli tutup durumuyla geri getirir; giriş ekranı "Giriliyor…" hâlinde kilitli dönmemelidir.
  test("çıkış yapıldıktan sonra başka rollerle art arda girilebilir", async ({ page }) => {
    await page.goto("/login");
    for (const { button, name } of [
      { button: "Eğitmen", name: "Deniz Eğitmen" },
      { button: "Jüri", name: "Ece Jüri" },
      { button: "Eğitmen", name: "Deniz Eğitmen" },
    ]) {
      const role = page.getByRole("button", { name: new RegExp("^" + button) });
      if (!(await role.isVisible())) await page.getByText("Demo hesaplar").filter({ visible: true }).click();
      await role.click();
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(page.getByText(name).filter({ visible: true }).first()).toBeVisible();
      await page.getByRole("button", { name: "Kullanıcı menüsü" }).click();
      await page.getByRole("menuitem", { name: "Çıkış yap" }).click();
      await expect(page).toHaveURL(/\/login/);
      await expect(page.getByText("Demo hesaplar").filter({ visible: true })).toBeVisible();
      await expect(page.getByText("Giriliyor…").filter({ visible: true })).toHaveCount(0);
    }
  });

  test("girişten sonra tarayıcının geri tuşuyla dönülünce roller yeniden seçilebilir", async ({ page }) => {
    await page.goto("/login");
    await page.getByText("Demo hesaplar").filter({ visible: true }).click();
    await page.getByRole("button", { name: /^Eğitmen/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("button", { name: /^Eğitmen/ })).toBeEnabled();
  });

  test("bağlantı koparsa hata gösterilir ve yeniden denenebilir", async ({ page }) => {
    await page.goto("/login");
    await page.getByText("Demo hesaplar").filter({ visible: true }).click();
    await page.route("**/api/auth/demo/sign-in", (route) => route.abort());
    await page.getByRole("button", { name: /^Eğitmen/ }).click();
    await expect(page.getByText("Demo hesabı açılamadı.")).toBeVisible();
    await page.unroute("**/api/auth/demo/sign-in");
    await page.getByRole("button", { name: /^Eğitmen/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("çıkıştan sonra giriş formunda önceki kullanıcının bilgileri kalmaz", async ({ page }) => {
    await login(page, ADMIN_EMAIL);
    await page.getByRole("button", { name: "Kullanıcı menüsü" }).click();
    await page.getByRole("menuitem", { name: "Çıkış yap" }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("textbox", { name: "E-posta" })).toHaveValue("");
    await expect(page.getByLabel("Şifre", { exact: true }).filter({ visible: true })).toHaveValue("");
  });

  test("başvuru formu demo sitesinde gerçek bilgi girilmemesi için uyarır", async ({ page }) => {
    await page.goto("/events/oyun-gelistirme-kampi-2027/apply");
    await expect(page.getByText("Bu bir demo sitesidir").filter({ visible: true })).toBeVisible();
  });
});
