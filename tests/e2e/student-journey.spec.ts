import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, login, resetRateLimits, testDbQuery } from "./helpers";

test.beforeEach(resetRateLimits);

const visible = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();
const slug = "e2e-ogrenci-yolculugu";
const email = "202677777@baun.edu.tr";
const password = "Ogrenci-Yolculugu-2027";

/** Aday değerlendirme aşamasında tek başvurulu etkinlik; katilimci2 aynı etkinlikte tasarımcı katılımcıdır. */
async function seedJourneyEvent() {
  const [event] = await testDbQuery<{ id: string }>(
    `INSERT INTO events (id, slug, name, year, "publishStatus", phase, "applicationOpensAt", "applicationClosesAt", "startsAt", "endsAt", "creativeInputDeadline", "competitionStartsAt", "competitionEndsAt", "submissionDeadline", "publishedAt", "updatedAt")
     VALUES (gen_random_uuid(), $1, 'E2E Öğrenci Yolculuğu', 2027, 'PUBLISHED', 'CANDIDATE_REVIEW', now() - interval '20 days', now() - interval '1 day', now() + interval '1 day', now() + interval '20 days', now() + interval '2 days', now() + interval '3 days', now() + interval '5 days', now() + interval '5 days', now(), now()) RETURNING id`, [slug]);
  await testDbQuery(`INSERT INTO event_settings ("eventId", "programmerQuota", "designerQuota", "updatedAt") VALUES ($1, 1, 1, now())`, [event.id]);
  await testDbQuery(`INSERT INTO event_themes ("eventId", "updatedAt") VALUES ($1, now())`, [event.id]);
  await testDbQuery(`INSERT INTO application_settings ("eventId", "isEnabled", "updatedAt") VALUES ($1, true, now())`, [event.id]);
  await testDbQuery(
    `INSERT INTO applications (id, "eventId", email, "emailVerifiedAt", "fullName", "studentNumber", phone, "facultyId", "departmentName", grade, gpa, category, "studentStatus", status, "updatedAt")
     SELECT gen_random_uuid(), $1, $2, now(), 'Ada Yolcu', '202677777', '05550002233', id, 'Bilgisayar Mühendisliği', 2, 3.20, 'PROGRAMMER', 'VERIFIED', 'UNDER_REVIEW', now() FROM faculties WHERE "isActive" ORDER BY name LIMIT 1`, [event.id, email]);
  await testDbQuery(`INSERT INTO event_memberships (id, "eventId", "userId", role, category) SELECT gen_random_uuid(), $1, id, 'PARTICIPANT', 'DESIGNER' FROM users WHERE email = 'katilimci2@kamp.test'`, [event.id]);
  return event.id;
}

test("kabul edilen öğrenci daveti onaylar, şifresini belirler, yaratıcı girdilerini girer, takımını adlandırır ve oyununu teslim eder", async ({ page, browser }, testInfo) => {
  test.setTimeout(180_000);
  const eventId = await seedJourneyEvent();
  const shot = (target: Page, name: string) => target.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });

  // Organizatör: alanları ekler, başvuruyu kabul eder.
  await login(page, ADMIN_EMAIL);
  await page.goto(`/admin/events/${eventId}/teams`);
  await page.getByRole("button", { name: /Varsayılan alanları ekle/ }).click();
  await expect(visible(page, "5 girdi").or(page.getByLabel("Alan adı").nth(5))).toBeVisible();
  const [application] = await testDbQuery<{ id: string }>(`SELECT id FROM applications WHERE "eventId" = $1`, [eventId]);
  await page.goto(`/admin/events/${eventId}/applications/${application.id}`);
  await page.getByLabel("Başvuru sahibine açıklama").fill("Kampa kabul edildin.");
  await page.getByRole("button", { name: "Sonucu başvuru sahibine yayınla" }).click();
  await expect.poll(async () => (await testDbQuery(`SELECT id FROM email_outbox WHERE "to" = $1 AND "dedupeKey" LIKE 'admission-invite:%'`, [email])).length).toBe(1);

  // Öğrenci: davet → onay → şifre belirleme → ilk giriş.
  const student = await (await browser.newContext()).newPage();
  const [invite] = await testDbQuery<{ text: string }>(`SELECT text FROM email_outbox WHERE "to" = $1 AND "dedupeKey" LIKE 'admission-invite:%'`, [email]);
  await student.goto(invite.text.match(/https?:\/\/\S+\/track\?token=\S+/)![0]);
  await student.getByRole("button", { name: "Katılımımı onaylıyorum" }).click();
  await expect(visible(student, /Katılımın onaylandı/)).toBeVisible();
  const [activation] = await testDbQuery<{ text: string }>(`SELECT text FROM email_outbox WHERE "to" = $1 AND "dedupeKey" LIKE 'admission-activation:%'`, [email]);
  const activationUrl = activation.text.match(/https?:\/\/\S+\/reset-password\?\S+/)![0];
  await student.goto(activationUrl);
  await student.getByLabel("Yeni şifre", { exact: true }).fill(password);
  await student.getByLabel("Yeni şifre (tekrar)").fill(password);
  await student.getByRole("button", { name: "Şifremi belirle" }).click();
  await expect(visible(student, /Hesabınız etkinleştirildi/)).toBeVisible();
  // Bağlantı tek kullanımlıktır.
  await student.goto(activationUrl);
  await student.getByLabel("Yeni şifre", { exact: true }).fill(password + "x");
  await student.getByLabel("Yeni şifre (tekrar)").fill(password + "x");
  await student.getByRole("button", { name: "Şifremi belirle" }).click();
  await expect(visible(student, /Bağlantı geçersiz veya süresi dolmuş/)).toBeVisible();
  await login(student, email, password);
  await expect(visible(student, "5 zorunlu girdi eksik")).toBeVisible();
  await shot(student, "1-panel-girdiler-eksik");

  // Yaratıcı girdiler: gir, sonra son tarihe kadar değiştir.
  await student.getByRole("link", { name: "Girdilerimi gir" }).filter({ visible: true }).click();
  await expect(student.getByLabel("Kavram 1")).toBeVisible();
  await shot(student, "2-girdi-formu");
  await student.getByLabel("Kavram 1").fill("Yıldız");
  await student.getByLabel("Kavram 2").fill("Deniz");
  await student.getByLabel("Renk 1").fill("#112233");
  await student.getByLabel("Renk 2").fill("#ffcc00");
  await student.getByLabel("Cümle").fill("Yıldızlar denize düşünce harita değişir.");
  await student.getByRole("button", { name: "Girdilerimi kaydet" }).click();
  await expect(visible(student, /Yaratıcı girdilerin kaydedildi/)).toBeVisible();
  await student.reload();
  await student.getByLabel("Kavram 2").fill("Okyanus");
  await student.getByRole("button", { name: "Girdilerimi kaydet" }).click();
  await expect(visible(student, /Yaratıcı girdilerin kaydedildi/)).toBeVisible();
  await student.reload();
  await expect(student.getByLabel("Kavram 2")).toHaveValue("Okyanus");
  await expect(student.getByLabel("Renk 1")).toHaveValue("#112233");
  await student.goto("/dashboard");
  await expect(student.getByRole("link", { name: "Girdilerimi düzenle" }).filter({ visible: true })).toBeVisible();

  // Takımlar yayınlanana kadar başka katılımcı göremez.
  const mate = await (await browser.newContext()).newPage();
  await login(mate, "katilimci2@kamp.test");
  await mate.goto("/team");
  await expect(mate.getByRole("heading", { name: /E2E Öğrenci Yolculuğu/ }).filter({ visible: true })).toBeVisible();
  expect(await mate.content()).not.toContain("Okyanus");

  // Organizatör: 1 programcı + 1 tasarımcı, tek takım.
  await page.goto(`/admin/events/${eventId}/teams`);
  await page.getByLabel("Takım sayısı").fill("1");
  await page.getByLabel("Takım başına programcı").fill("1");
  await page.getByLabel("Takım başına tasarımcı").fill("1");
  await page.getByRole("button", { name: "Kuralları kaydet" }).click();
  await expect(visible(page, "Takım kuralları kaydedildi.")).toBeVisible();
  await page.getByRole("button", { name: /Takımları oluştur/ }).click();
  await page.getByRole("button", { name: "Bu dağılımı kesinleştir" }).click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button").last().click();
  await expect(page.getByRole("heading", { name: "Takımlar (1)" }).filter({ visible: true })).toBeVisible();
  await mate.reload();
  expect(await mate.content()).not.toContain("Okyanus");

  // Son tarih geçti, takımlar henüz açıklanmadı: form yerine kısa bilgi.
  await testDbQuery(`UPDATE events SET "creativeInputDeadline" = now() - interval '1 minute' WHERE id = $1`, [eventId]);
  await student.goto("/team");
  await expect(visible(student, /Girdi süresi sona erdi\. Takımlar açıklanınca/)).toBeVisible();
  await expect(student.getByRole("button", { name: "Girdilerimi kaydet" })).toHaveCount(0);
  await page.getByRole("button", { name: "Takımları katılımcılara yayınla" }).click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button").last().click();
  await expect(visible(page, /Yayınlandı ·/)).toBeVisible();
  await mate.reload();
  await expect(visible(mate, "Okyanus")).toBeVisible();

  // Takım: otomatik ad → öğrencinin verdiği ad, logo, tanıtım, GitHub.
  await student.goto("/team");
  await expect(student.getByRole("heading", { name: /Takım 1/ }).filter({ visible: true })).toBeVisible();
  // Girdiler artık takım kartında; kilitli form gösterilmez.
  await expect(visible(student, "Okyanus")).toBeVisible();
  await expect(student.getByRole("button", { name: "Girdilerimi kaydet" })).toHaveCount(0);
  await shot(student, "3-takim-yayinlandi");
  await student.getByRole("link", { name: "Takım adını ve logosunu düzenle" }).filter({ visible: true }).first().click();
  await expect(student.getByLabel("Takım adı")).toBeInViewport();
  await student.getByLabel("Takım adı").fill("Yıldız Haritası");
  await student.getByLabel("GitHub deposu (isteğe bağlı)").fill("https://github.com/ornek/yildiz-haritasi");
  await student.getByLabel("Takım tanıtımı").fill("Denizde yıldız arayan iki kişilik ekip.");
  await student.getByRole("button", { name: "Takım profilini kaydet" }).click();
  await expect(visible(student, "Takım profili kaydedildi.")).toBeVisible();
  await expect(student.getByRole("heading", { name: "Yıldız Haritası", level: 1 }).filter({ visible: true })).toBeVisible();
  await expect(student.getByRole("link", { name: "GitHub deposu" }).filter({ visible: true })).toHaveAttribute("href", "https://github.com/ornek/yildiz-haritasi");
  const cover = path.join(process.cwd(), "public", "images", "gamejam-campus-v2.webp");
  await student.locator("input[type=file]").first().setInputFiles(cover);
  await expect(student.getByRole("img", { name: "Yıldız Haritası logosu" }).filter({ visible: true }).first()).toBeVisible();

  // Görev: ekle ve paylaş; Devlog yaz.
  await student.getByLabel("Görev", { exact: true }).last().fill("Harita ekranı");
  await student.getByLabel("Sorumlu").last().selectOption({ index: 1 });
  await student.getByRole("button", { name: "Görev ekle" }).click();
  await expect(visible(student, "Görev eklendi.")).toBeVisible();
  await expect(student.locator("[data-slot=badge]", { hasText: "Yapılacak" }).filter({ visible: true })).toBeVisible();
  await student.getByLabel("Başlık", { exact: true }).fill("İlk gün");
  await student.getByLabel("Neler yaptınız?").fill("Harita ekranının ilk taslağı hazır.");
  await student.getByRole("button", { name: "Devlog paylaş" }).click();
  await expect(visible(student, "Devlog paylaşıldı.")).toBeVisible();
  await shot(student, "4-calisma-alani");

  // Yarışma başlar: oyun kaydı, iki sürüm, nihai teslim.
  await testDbQuery(`UPDATE events SET "competitionStartsAt" = now() - interval '1 hour' WHERE id = $1`, [eventId]);
  await student.getByRole("link", { name: "Oyun teslimi" }).filter({ visible: true }).first().click();
  await student.getByLabel("Oyun adı").fill("Yıldız Avcısı");
  await student.getByRole("button", { name: "Oyun kaydını oluştur" }).click();
  await expect(visible(student, "Oyun bilgileri kaydedildi.")).toBeVisible();
  for (const n of [1, 2]) {
    await student.getByLabel("Oyun sayfası bağlantısı").fill("https://example.com/yildiz-avcisi/" + n);
    await student.getByRole("button", { name: "Bağlantıyı ekle" }).click();
    await expect(visible(student, `${n}. sürüm`)).toBeVisible();
  }
  await student.getByRole("button", { name: "Nihai teslim olarak gönder" }).filter({ visible: true }).first().click();
  await expect(visible(student, /Teslim edildi · 2\. sürüm/)).toBeVisible();
  await expect(student.locator("[data-slot=badge]", { hasText: "Yayın onayı bekliyor" }).filter({ visible: true })).toBeVisible();
  await shot(student, "5-oyun-teslimi");
});
