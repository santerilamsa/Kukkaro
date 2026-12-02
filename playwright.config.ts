import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173'

export default defineConfig({
  testDir: './e2e',
  // Oma pääte, jottei Vitest yritä ajaa näitä
  testMatch: '**/*.e2e.ts',
  workers: 1,
  reporter: 'list',
  // CI:ssä kylmä kehityspalvelin ja etäinen kanta vievät enemmän aikaa
  timeout: process.env.CI ? 90_000 : 30_000,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  use: {
    baseURL,
    locale: 'fi-FI',
    // Trace-tiedostoon tallentuisi myös kirjoitettu salasana
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Käynnistää kehityspalvelimen, ellei se ole jo päällä
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run dev -- --port 5173 --strictPort', url: baseURL, reuseExistingServer: true },
})
