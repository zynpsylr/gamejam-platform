import { expect, test } from "@playwright/test";
import pg from "pg";
import { ADMIN_EMAIL, eventIdBySlug, login } from "./helpers";

const slug = "oyun-gelistirme-kampi-2027";
async function verificationUrl(email: string) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ text: string }>('SELECT text FROM email_outbox WHERE "to" = $1 ORDER BY "createdAt" DESC LIMIT 1', [email]);
    return rows[0].text.match(/https?:\/\/\S+\/verify\?token=\S+/)![0];
  } finally { await client.end(); }
}
test("e-posta sahipliği, gerçek başvuru, güncelleme, organizatör kontrolü ve özel transkript", async ({ page, browser }, testInfo) => {
  test.setTimeout(90_000);
  const email = "202699999@baun.edu.tr";
  await page.goto("/events/" + slug + "/apply");
  await expect(page.locator("#fullName")).toHaveCount(1);
  await expect(page.locator("#fullName")).toBeVisible();
  await expect(page.locator("#verification-code")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("geliştirme ortamı");
  await page.getByLabel("Üniversite e-posta adresi", { exact: false }).fill("aday@gmail.com");
  await page.getByLabel("Ad soyad", { exact: false }).fill("E2E Başvuru Öğrencisi");
  await page.getByLabel("Öğrenci numarası", { exact: false }).fill("202699999");
  await page.getByLabel("Telefon", { exact: false }).fill("05551112233");
  await page.getByLabel("Fakülte / yüksekokul", { exact: false }).selectOption({ label: "Mühendislik Fakültesi" });
  await page.getByLabel("Bölüm *", { exact: true }).selectOption({ label: "Bilgisayar Mühendisliği" });
  await page.getByLabel("Sınıf *", { exact: true }).selectOption("2");
  await page.getByLabel("Genel not ortalaması", { exact: false }).fill("3,45");
  await page.getByLabel("Başvuru kategorisi", { exact: false }).selectOption("PROGRAMMER");
  await page.locator("#transcript").setInputFiles({ name: "e2e-transkript.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF") });
  await page.getByRole("button", { name: "Başvurumu gönder" }).click();
  await expect(page.getByText("İzin verilen üniversite e-posta adresini kullan.")).toBeVisible();
  await page.getByLabel("Üniversite e-posta adresi", { exact: false }).fill(email);
  await page.getByRole("button", { name: "Başvurumu gönder" }).click();
  await expect(page.getByRole("heading", { name: "E-postanı doğrula" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Yeniden kod iste", exact: false })).toBeDisabled();
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL }); await client.connect();
  const mail = await client.query<{ text: string }>('SELECT text FROM email_outbox WHERE "to" = $1 ORDER BY "createdAt" DESC LIMIT 1', [email]); await client.end();
  const code = mail.rows[0].text.match(/kodun: (\d{6})/)![1];
  await page.getByLabel("Doğrulama kodu").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Başvuruyu tamamla" }).click();
  await expect(page.getByText("Doğrulama kodu yanlış.", { exact: false })).toBeVisible();
  await page.getByLabel("Doğrulama kodu").fill(code);
  await page.getByRole("button", { name: "Başvuruyu tamamla" }).click();
  await expect(page.getByRole("heading", { name: "Başvurun kaydedildi." })).toBeVisible();
  await expect(page.getByText("Başvuru numarası:", { exact: false })).toBeVisible();
  const url = await verificationUrl(email);
  await page.locator("#phone").fill("05559998877");
  await page.getByRole("button", { name: "Başvuruyu güncelle" }).click();
  await expect(page.getByText("Başvurun güncellendi.", { exact: false })).toBeVisible();
  await page.reload(); await expect(page.locator("#phone")).toHaveCount(1); await expect(page.locator("#phone")).toHaveValue("05559998877");
  await expect(page.getByText("Mevcut: e2e-transkript.pdf", { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("application-desktop.png"), fullPage: true });

  const stranger = await browser.newContext(); const other = await stranger.newPage();
  await other.goto("/events/" + slug + "/apply");
  await expect(other.locator("#fullName")).toHaveCount(1);
  await expect(other.locator("#fullName")).toHaveValue("");

  const admin = await page.context().newPage(); await login(admin, ADMIN_EMAIL);
  const eventId = await eventIdBySlug(slug);
  await admin.goto("/admin/events/" + eventId + "/applications");
  await admin.getByRole("link", { name: "E2E Başvuru Öğrencisi" }).click();
  await expect(admin.getByRole("heading", { name: "E2E Başvuru Öğrencisi" })).toBeVisible();
  const fileLink = admin.getByRole("link", { name: "e2e-transkript.pdf", exact: false });
  await expect(fileLink).toHaveCount(1);
  const fileUrl = await fileLink.getAttribute("href");
  const forbidden = await stranger.request.get(fileUrl!, { maxRedirects: 0 });
  expect(forbidden.status()).not.toBe(200);
  const download = await admin.request.get(fileUrl!);
  expect(download.status()).toBe(200); expect(download.headers()["cache-control"]).toContain("no-store");
  expect(download.headers()["content-disposition"]).toContain("attachment");
  expect((await download.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await admin.locator("#student-status").selectOption("VERIFIED");
  await admin.getByRole("button", { name: "Öğrencilik kontrolünü kaydet" }).click();
  await expect(admin.getByText("Öğrencilik kontrolü kaydedildi.")).toBeVisible();
  await page.reload(); await expect(page.getByText("Öğrencilik doğrulandı", { exact: false })).toBeVisible();
  await other.goto(url); await expect(other.getByRole("button", { name: "E-postamı doğrula" })).toHaveCount(1); await other.getByRole("button", { name: "E-postamı doğrula" }).click();
  await expect(other.getByRole("heading", { name: "Başvurun kaydedildi." })).toBeVisible();
  await other.goto(url); await expect(other.getByRole("button", { name: "E-postamı doğrula" })).toHaveCount(1); await other.getByRole("button", { name: "E-postamı doğrula" }).click();
  await expect(other.getByText("geçersiz veya süresi dolmuş", { exact: false })).toBeVisible();
  await stranger.close(); await admin.close();
});

test("hero ilk ekrana sığar, maskot animasyonludur ve etkinlik kutuları yan yanadır", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(page.locator(".camp-hero-meta")).toHaveCount(1);
  await expect(page.locator(".camp-hero-meta")).toHaveCSS("opacity", "1");
  const bounds = await page.locator(".camp-hero").boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(770);
  await expect(page.locator(".camp-arcade-eye")).toHaveCSS("animation-name", "arcade-blink");
  await expect(page.locator(".camp-arcade-eye")).toHaveCSS("clip-path", /^polygon/);
  await expect.poll(() => page.locator(".camp-arcade-eye").evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const cards = await page.locator(".camp-event-pair section").all();
  const a = await cards[0].boundingBox(), b = await cards[1].boundingBox();
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  await page.screenshot({ path: testInfo.outputPath("hero-1366.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".camp-arcade-eye")).toHaveCSS("animation-name", "none");
});


test("alt dinozor Enter ile zıplar ve yeniden zıplayabilir", async ({ page }) => {
  await page.goto("/");
  await page.locator(".footer-dino-strip").scrollIntoViewIfNeeded();
  await page.getByText("Enter ↵ ile zıpla").click();
  const dino = page.locator(".footer-dino-strip [data-jumping]");
  await page.keyboard.press("Enter"); await expect(dino).toHaveAttribute("data-jumping", "true");
  await expect(dino).toHaveAttribute("data-jumping", "false");
  await page.keyboard.press("Enter"); await expect(dino).toHaveAttribute("data-jumping", "true");
  await expect(dino).toHaveAttribute("data-jumping", "false");
});
