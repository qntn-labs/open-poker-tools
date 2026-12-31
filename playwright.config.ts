import { defineConfig } from '@playwright/test'

const PORT = 3100
const baseURL = `http://localhost:${PORT}`

/** Runs against the production build: `bun run build` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    actionTimeout: 5_000,
    locale: 'en-GB',
    trace: 'on-first-retry',
    // For machines that bring their own Chromium.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'node scripts/migrate.mjs && node .output/server/index.mjs',
    url: `${baseURL}/api/health`,
    env: {
      PORT: String(PORT),
      DATABASE_URL:
        process.env.E2E_DATABASE_URL ??
        'postgres://postgres:postgres@localhost:5434/e2e',
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: 'only-for-browser-tests-never-deployed',
      EMAIL_DELIVERY: 'log',
      LOG_LEVEL: 'error',
    },
  },
})
