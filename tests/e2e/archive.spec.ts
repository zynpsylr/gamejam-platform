import { expect, test } from "@playwright/test";

test("arşivlenmiş etkinlik sayfası özet sayıları, takımları ve oyunu gösterir", async ({ page }) => {
  await page.goto("/events/oyun-gelistirme-kampi-2025");
  const summary = page.getByRole("region", { name: "Etkinlik özeti" });
  await expect(summary).toContainText("Teslim edilen oyun");
  await expect(summary).toContainText("Katılımcı");
  const teams = page.getByRole("region", { name: "Takımlar" });
  await expect(teams).toContainText("Kum Saati");
  await teams.getByRole("link", { name: "Kum Saati Feneri" }).click();
  await expect(page).toHaveURL(/\/games\//);
});
