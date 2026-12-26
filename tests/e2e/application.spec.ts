import { expect, test } from "@playwright/test";
import pg from "pg";
import { ADMIN_EMAIL, eventIdBySlug, login } from "./helpers";

const slug = "oyun-gelistirme-kampi-2027";
async function trackingUrl(email: string) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ text: string }>('SELECT text FROM email_outbox WHERE "to" = $1 ORDER BY "createdAt" DESC LIMIT 1', [email]);
    return rows[0].text.match(/https?:\/\/\S+\/track\?token=\S+/)![0];
  } finally { await client.end(); }
}
test("tek adımda başvuru, takip bağlantısı, güncelleme, organizatör kontrolü ve özel transkript", async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const email = "202699999@baun.edu.tr";
  await page.goto("/events/" + slug + "/apply");
  await expect(page.getByRole("heading", { name: "Önce tanışalım." })).toBeVisible();
  await page.getByRole("link", { name: "Evet, başvurumu takip et" }).click();
  await expect(page.getByRole("button", { name: "Takip bağlantımı gönder" })).toBeVisible();
  await expect(page.getByText("geliştirme ortamı", { exact: false })).toHaveCount(0);
  await page.getByRole("link", { name: "Başvuru formuna dön" }).click();
  await expect(page.getByRole("heading", { name: "Önce tanışalım." })).toBeVisible();
  await page.getByLabel("Ad soyad", { exact: false }).fill("E2E Başvuru Öğrencisi");
  await page.getByLabel("Öğrenci numarası", { exact: false }).fill("202699999");
  await page.getByLabel("Telefon", { exact: false }).fill("05551112233");
  await page.getByLabel("Fakülte / yüksekokul", { exact: false }).selectOption({ label: "Mühendislik Fakültesi" });
  await page.getByLabel("Bölüm *", { exact: true }).selectOption({ label: "Bilgisayar Mühendisliği" });
  await page.getByLabel("Sınıf *", { exact: true }).selectOption("2");
  await page.getByLabel("Genel not ortalaması", { exact: false }).fill("3,45");
  await page.getByLabel("Başvuru kategorisi", { exact: false }).selectOption("PROGRAMMER");
  await page.locator("#transcript").setInputFiles({ name: "e2e-transkript.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF") });
  await page.getByLabel("Üniversite e-postan *").fill("aday@gmail.com");
  await page.getByRole("button", { name: "Başvurumu gönder" }).click();
  await expect(page.getByText("Üniversite e-posta adresini yaz", { exact: false }).filter({ visible: true })).toBeVisible();
  await page.getByLabel("Üniversite e-postan *").fill(email);
  await page.getByRole("button", { name: "Başvurumu gönder" }).click();
  await expect(page.getByRole("heading", { name: "Başvurun kaydedildi." })).toBeVisible();
  await page.locator("#phone").fill("05559998877");
  await page.getByRole("button", { name: "Başvuruyu güncelle" }).click();
  await expect(page.getByText("Başvurun güncellendi.", { exact: false }).filter({ visible: true })).toBeVisible();
  await page.reload(); await expect(page.locator("#main #phone")).toHaveValue("05559998877");
  await expect(page.getByText("Mevcut: e2e-transkript.pdf", { exact: false }).filter({ visible: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("application-desktop.png"), fullPage: true });

  const stranger = await browser.newContext(); const other = await stranger.newPage();
  await other.goto("/events/" + slug + "/apply");
  await expect(other.locator("#fullName")).toHaveValue("");
  await expect(other.getByText("E2E Başvuru Öğrencisi")).toHaveCount(0);
  await other.goto("/events/" + slug + "/apply/track?token=" + "a".repeat(43));
  await expect(other.getByText("geçersiz ya da süresi dolmuş", { exact: false }).filter({ visible: true })).toBeVisible();

  const admin = await page.context().newPage(); await login(admin, ADMIN_EMAIL);
  const eventId = await eventIdBySlug(slug);
  await admin.goto("/admin/events/" + eventId + "/applications");
  const search = admin.getByLabel("Ad, öğrenci numarası veya e-posta");
  await search.fill("böyle biri yok"); await admin.getByRole("button", { name: "Filtrele" }).click();
  await expect(admin.getByText("Bu filtrelerle eşleşen başvuru yok.").filter({ visible: true })).toBeVisible();
  await search.fill("202699999"); await admin.getByLabel("Kategori", { exact: true }).selectOption("PROGRAMMER"); await admin.getByRole("button", { name: "Filtrele" }).click();
  await expect(admin).toHaveURL(/q=202699999/);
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
  await expect(admin.getByText("Öğrencilik kontrolü kaydedildi.").filter({ visible: true })).toBeVisible();
  await expect(admin.getByText("bağlantısı henüz açılmadı", { exact: false }).filter({ visible: true })).toBeVisible();
  // E-postadaki takip bağlantısı başka cihazda ek adım istemeden başvuruyu açar.
  await other.goto(await trackingUrl(email));
  await expect(other).toHaveURL(new RegExp("/events/" + slug + "/apply$"));
  await expect(other.getByText("Öğrencilik doğrulandı", { exact: false }).filter({ visible: true })).toBeVisible();
  await stranger.close(); await admin.close();
});

test("hero ilk ekrana sığar, maskot animasyonludur ve etkinlik kutuları yan yanadır", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(page.locator("#main .camp-hero-meta")).toHaveCSS("opacity", "1");
  const bounds = await page.locator(".camp-hero").boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(770);
  await expect(page.locator(".camp-scene-dino")).toHaveCSS("animation-name", "dino-idle");
  const cards = await page.locator(".camp-event-pair section").all();
  const a = await cards[0].boundingBox(), b = await cards[1].boundingBox();
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  await page.screenshot({ path: testInfo.outputPath("hero-1366.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".camp-scene-dino")).toHaveCSS("animation-name", "none");
});
