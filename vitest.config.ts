// Vitest configuration: unit tests only. The browser suite in tests/browser belongs to Playwright.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'] },
})
