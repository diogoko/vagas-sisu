import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

// Unit tests for the app's pure logic (src/**/*.test.ts). The browser tests
// in e2e/ run with Playwright: see playwright.config.ts.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.ts'],
    },
  }),
)
