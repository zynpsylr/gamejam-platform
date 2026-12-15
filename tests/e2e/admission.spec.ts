import { expect, test } from "@playwright/test";
import pg from "pg";
import { ADMIN_EMAIL, login } from "./helpers";

const slug = "e2e-kabul-etkinligi";
const email = "202688888@baun.edu.tr";

async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try { return (await client.query<T>(sql, params)).rows; } finally { await client.end(); }
}

/** Aday değerlendirme aşamasında, öğrenciliği doğrulanmış tek başvurusu olan ayrı bir sentetik etkinlik. */
async function seedCandidateReviewEvent() {
  const [event] = await query<{ id: string }>(
    `INSERT INTO events (id, slug, name, year, "publishStatus", phase, "applicationOpensAt", "applicationClosesAt", "startsAt", "endsAt", "publishedAt", "updatedAt")
     VALUES (gen_random_uuid(), $1, 'E2E Kabul Etkinliği', 2027, 'PUBLISHED', 'CANDIDATE_REVIEW', now() - interval '20 days', now() - interval '1 day', now() + interval '10 days', now() + interval '20 days', now(), now()) RETURNING id`, [slug]);
  await query(`INSERT INTO event_settings ("eventId", "programmerQuota", "designerQuota", "updatedAt") VALUES ($1, 1, 1, now())`, [event.id]);
  await query(`INSERT INTO event_themes ("eventId", "updatedAt") VALUES ($1, now())`, [event.id]);
  await query(`INSERT INTO application_settings ("eventId", "isEnabled", "updatedAt") VALUES ($1, true, now())`, [event.id]);
  const [faculty] = await query<{ id: string }>(`SELECT id FROM faculties WHERE "isActive" ORDER BY name LIMIT 1`);
  await query(
    `INSERT INTO applications (id, "eventId", email, "emailVerifiedAt", "fullName", "studentNumber", phone, "facultyId", "departmentName", grade, gpa, category, "studentStatus", status, "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, now(), 'E2E Kabul Adayı', '202688888', '05550001122', $3, 'Bilgisayar Mühendisliği', 2, 3.10, 'PROGRAMMER', 'VERIFIED', 'UNDER_REVIEW', now())`, [event.id, email, faculty.id]);
  return event.id;
}

test("organizatör puanlar ve sıralamayla sonucu yayınlar; aday davetini onaylayınca katılımcı hesabı oluşur", async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const eventId = await seedCandidateReviewEvent();
  await login(page, ADMIN_EMAIL);
  await page.goto("/admin/events/" + eventId + "/applications/ranking");
  await expect(page.getByRole("heading", { name: "Değerlendirme ve sıralama" })).toBeVisible();
  await page.getByLabel("Kriter adı").last().fill("Motivasyon");
  await page.getByLabel("Ağırlık (1–100)").last().fill("100");
  await page.getByRole("button", { name: "Kriter ekle" }).click();
  await expect(page.getByText("Kriter kaydedildi.").filter({ visible: true })).toBeVisible();

  await page.getByRole("link", { name: "E2E Kabul Adayı" }).first().click();
  await page.getByLabel("Motivasyon (0–10, ağırlık 100)").fill("8");
  await page.getByLabel("Özel not (isteğe bağlı)").fill("Takım çalışmasına yatkın.");
  await page.getByRole("button", { name: "Değerlendirmemi kaydet" }).click();
  await expect(page.getByText("Değerlendirmen kaydedildi.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Takım çalışmasına yatkın." })).toBeVisible();

  await page.goto("/admin/events/" + eventId + "/applications/ranking");
  await expect(page.getByRole("cell", { name: "80.00" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Kontenjan içinde (asil)").filter({ visible: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("ranking.png"), fullPage: true });
  await page.getByRole("button", { name: "Sıralamaya göre sonuçları yayınla" }).click();
  await page.getByRole("button", { name: "Yayınla" }).click();
  await expect(page.getByText("Sonuçlar yayınlandı: 1 asil, 0 yedek, 0 ret.", { exact: false }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Davet bekliyor" })).toBeVisible();

  const applicant = await (await browser.newContext()).newPage();
  await applicant.goto("/events/" + slug + "/apply");
  await applicant.getByLabel("Üniversite e-postan").fill(email);
  await applicant.getByRole("button", { name: "Doğrulama bağlantısı iste" }).click();
  await expect(applicant.getByText("güvenli bağlantı e-posta kuyruğuna alınır", { exact: false }).filter({ visible: true })).toBeVisible();
  const [mail] = await query<{ text: string }>(`SELECT text FROM email_outbox WHERE "to" = $1 AND "dedupeKey" LIKE 'application-access:%' ORDER BY "createdAt" DESC LIMIT 1`, [email]);
  await applicant.goto(mail.text.match(/https?:\/\/\S+\/verify\?token=\S+/)![0]);
  await applicant.getByRole("button", { name: "E-postamı doğrula" }).click();
  await expect(applicant.getByText("Kabul edildi", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(applicant.getByText("asil katılımcı olarak kabul edildin", { exact: false }).filter({ visible: true })).toBeVisible();
  await applicant.getByRole("button", { name: "Katılımımı onaylıyorum" }).click();
  await expect(applicant.getByText("Katılımın onaylandı. Hesap etkinleştirme bağlantın e-posta kuyruğuna alındı.").filter({ visible: true })).toBeVisible();
  await applicant.reload();
  await expect(applicant.getByText("Katılım onaylandı", { exact: true }).filter({ visible: true })).toBeVisible();
  await applicant.screenshot({ path: testInfo.outputPath("admission-confirmed.png"), fullPage: true });

  const membership = await query<{ role: string }>(`SELECT m.role FROM event_memberships m JOIN users u ON u.id = m."userId" WHERE u.email = $1 AND m."eventId" = $2`, [email, eventId]);
  expect(membership).toEqual([{ role: "PARTICIPANT" }]);
  const activation = await query(`SELECT id FROM email_outbox WHERE "to" = $1 AND "dedupeKey" LIKE 'admission-activation:%'`, [email]);
  expect(activation).toHaveLength(1);
  await page.reload();
  await expect(page.getByRole("cell", { name: "Katılım onaylandı" })).toBeVisible();
});
