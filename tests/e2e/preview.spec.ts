import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, login, testDbQuery } from "./helpers";

test("taslak etkinlik yayından önce ön izlenir; ziyaretçi göremez", async ({ page, browser }) => {
  const [event] = await testDbQuery<{ id: string }>(`INSERT INTO events (id, slug, name, year, "publishStatus", phase, summary, "updatedAt") VALUES (gen_random_uuid(), 'e2e-taslak-on-izleme', 'E2E Taslak Etkinlik', 2028, 'DRAFT', 'PRE_APPLICATION', 'Taslak özeti', now()) RETURNING id`);
  await testDbQuery(`INSERT INTO event_themes ("eventId", "updatedAt") VALUES ($1, now())`, [event.id]);
  await login(page, ADMIN_EMAIL);
  await page.goto("/admin/events/" + event.id);
  await page.getByRole("link", { name: "Sayfayı ön izle" }).click();
  await expect(page.getByText("Ön izleme: bu etkinlik taslak", { exact: false }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "E2E Taslak Etkinlik" })).toBeVisible();

  const visitor = await (await browser.newContext()).newPage();
  for (const path of ["/preview", ""]) {
    await visitor.goto("/events/e2e-taslak-on-izleme" + path);
    await expect(visitor.getByRole("heading", { name: "Aradığınız sayfa bulunamadı" })).toBeVisible();
    await expect(visitor.getByText("Taslak özeti")).toHaveCount(0);
  }
});
