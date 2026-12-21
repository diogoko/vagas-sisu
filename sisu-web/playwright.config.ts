import { defineConfig, devices } from '@playwright/test'

const PORT = 4174
const CI = !!process.env.CI
// Set to test a deployed site instead of a local build, e.g.
// E2E_BASE_URL=https://diogoko.github.io/vagas-sisu/ npm run test:e2e
const REMOTE_URL = process.env.E2E_BASE_URL

/**
 * End-to-end tests (e2e/). They run against the production build served by
 * `vite preview`, on a desktop and a phone viewport. The data files are
 * replaced by a small fixture dataset (see e2e/fixtures/), except in
 * real-data.spec.ts.
 *
 * Tests that only make sense on one layout are tagged @desktop-only or
 * @mobile-only, and the other project leaves them out (grepInvert) instead
 * of reporting them as skipped.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: REMOTE_URL ?? `http://localhost:${PORT}/vagas-sisu/`,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      grepInvert: /@mobile-only/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      // Below Tailwind's lg breakpoint: mobile layout, touch events
      name: 'mobile',
      grepInvert: /@desktop-only/,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: REMOTE_URL ? undefined : {
    command: `vite build && vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/vagas-sisu/`,
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
})
