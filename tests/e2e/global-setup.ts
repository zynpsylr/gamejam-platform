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
}
