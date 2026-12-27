import { expect, test } from "@playwright/test";
import { resetRateLimits } from "./helpers";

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

  test("başvuru formu demo sitesinde gerçek bilgi girilmemesi için uyarır", async ({ page }) => {
    await page.goto("/events/oyun-gelistirme-kampi-2027/apply");
    await expect(page.getByText("Bu bir demo sitesidir").filter({ visible: true })).toBeVisible();
  });
});
