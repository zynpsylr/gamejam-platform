import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

// E2E testleri ayrı test veritabanını (.env.test) kullanır.
// Paket parçalara bölünüp aynı anda çalıştırılacaksa her parçaya ayrı ortam dosyası (ayrı veritabanı, port, depo) verilir.
config({ path: process.env.E2E_ENV_FILE ?? ".env.test", override: true, quiet: true });

const port = Number(new URL(process.env.APP_URL ?? "http://localhost:3100").port || 3100);

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.APP_URL,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Playwright tarayıcısı indirilemeyen ortamlarda sistem Chrome'u kullanılabilir.
        launchOptions: process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {},
      },
    },
  ],
  webServer: {
    // Önce `npm run build` çalıştırılmış olmalı.
    command: `npx next start -p ${port}`,
    url: `${process.env.APP_URL}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    // Demo hesapları kutusu testlerde açıktır (tests/e2e/demo-login.spec.ts); kapalı hâli entegrasyon testindedir.
    env: { ...process.env, DEMO_LOGIN: "true" } as Record<string, string>,
  },
});
