import { defineConfig, devices } from '@playwright/test'

const isCi = Boolean(process.env.CI)

// Tests the static export in out/, so run `pnpm build` first.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: isCi ? 2 : 4,
  // Quality reads the list reporter's lines for passed tests as findings.
  reporter: 'dot',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 13'] } }
  ],
  webServer: {
    // The system picks a free port, so another project's server never answers these tests.
    command: 'node scripts/preview.mjs',
    env: { PORT: '0' },
    wait: { stdout: /Local (?<PLAYWRIGHT_TEST_BASE_URL>http:\/\/127\.0\.0\.1:\d+)\//u }
  }
})
