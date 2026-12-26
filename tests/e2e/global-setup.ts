import { execSync } from "node:child_process";
import pg from "pg";

/**
 * E2E öncesi: test veritabanını güncel migration'lara getirir, tabloları boşaltır ve sentetik demo verisini yükler.
 * Yalnızca adı _test ile biten veritabanında çalışır.
 */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/_test(\?|$)/.test(url)) throw new Error("E2E testleri yalnızca _test veritabanında çalışır.");
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
    );
    if (rows.length > 0) await client.query(`TRUNCATE TABLE ${rows.map((r) => `"${r.tablename}"`).join(", ")} CASCADE`);
  } finally {
    await client.end();
  }

  execSync("npx prisma db seed", { stdio: "inherit", env: process.env });

  // Seed'de yalnızca bir katılımcı giriş yapabilir. Başka katılımcı gerektiren senaryolar için ikisine test veritabanında aynı şifre verilir.
  const seeded = new pg.Client({ connectionString: url });
  await seeded.connect();
  try {
    await seeded.query(`INSERT INTO accounts (id, "userId", "accountId", "providerId", password, "updatedAt")
      SELECT gen_random_uuid(), u.id, u.id::text, 'credential', a.password, now()
      FROM users u, accounts a JOIN users src ON src.id = a."userId"
      WHERE src.email = 'katilimci1@kamp.test' AND a."providerId" = 'credential' AND u.email IN ('katilimci2@kamp.test', 'katilimci3@kamp.test')`);
  } finally {
    await seeded.end();
  }
}
