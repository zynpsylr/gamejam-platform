import { expect, type Page } from "@playwright/test";
import pg from "pg";

export const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? "").toLowerCase();
export const PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "";

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

/** Testlerde kimlik bulmak için test veritabanına doğrudan, salt okuma sorgusu. */
export async function eventIdBySlug(slug: string): Promise<string> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query<{ id: string }>('SELECT id FROM events WHERE slug = $1', [slug]);
    return result.rows[0].id;
  } finally {
    await client.end();
  }
}

/**
 * Tüm E2E paketi aynı IP'den dakikada 10'dan fazla giriş yapar. Uygulamadaki hız sınırı kapatılmaz;
 * yalnızca test veritabanındaki sayaçlar bir sonraki senaryodan önce sıfırlanır.
 */
export async function resetRateLimits() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/_test(\?|$)/.test(url)) throw new Error("Yalnızca _test veritabanında kullanılabilir.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("DELETE FROM rate_limits");
  } finally {
    await client.end();
  }
}

/** Yalnızca _test veritabanında: senaryonun ihtiyaç duyduğu takvim gibi verileri hazırlamak için doğrudan sorgu. */
export async function testDbQuery<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const url = process.env.DATABASE_URL ?? "";
  if (!/_test(\?|$)/.test(url)) throw new Error("Yalnızca _test veritabanında kullanılabilir.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query<T>(sql, params)).rows;
  } finally {
    await client.end();
  }
}
