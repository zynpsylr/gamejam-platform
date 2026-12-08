import { config } from "dotenv";

/** .env.test dosyasını yükler ve yanlışlıkla geliştirme/üretim veritabanına bağlanmayı engeller. */
export function loadTestEnv() {
  config({ path: ".env.test", override: true, quiet: true });
  const url = process.env.DATABASE_URL ?? "";
  if (!/_test(\?|$)/.test(url)) {
    throw new Error("Testler yalnızca adı _test ile biten bir veritabanında çalışır (.env.test → DATABASE_URL).");
  }
}
