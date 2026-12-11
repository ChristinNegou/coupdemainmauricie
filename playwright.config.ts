import { defineConfig } from "@playwright/test";

/**
 * Test du parcours principal (MANUEL §12, phase 9) contre le projet Supabase de dev et
 * Stripe en mode test. Compile dans `.next-e2e` et sert sur le port 3200.
 * Lancer : `pnpm test:e2e` (Chrome installé requis ; aucune clé live acceptée).
 */
const PORT = 3200;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    locale: "fr-CA",
    timezoneId: "America/Toronto",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm exec next build && pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}/`,
    timeout: 400_000,
    reuseExistingServer: false,
    env: {
      NEXT_DIST_DIR: ".next-e2e",
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
    },
  },
});
