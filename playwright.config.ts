// Playwright configuration: runs the engine proofs against the playground in Chromium, Firefox and WebKit.
import { defineConfig, devices } from '@playwright/test'

const DEV_URL = 'http://localhost:5173'

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: DEV_URL },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: `${DEV_URL}/proofs/`,
    reuseExistingServer: true,
  },
})
