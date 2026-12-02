import { expect, type Page } from '@playwright/test'

// Testitilin tunnukset tulevat ympäristömuuttujista, niitä ei kirjoiteta koodiin
const email = process.env.E2E_EMAIL
const password = process.env.E2E_PASSWORD

export const hasCredentials = Boolean(email && password)
export const skipReason = 'Aseta ympäristömuuttujat E2E_EMAIL ja E2E_PASSWORD'

export async function login(page: Page) {
  await page.goto('./')
  await page.getByLabel('Sähköposti').fill(email!)
  await page.getByLabel('Salasana').fill(password!)
  await page.getByRole('button', { name: 'Kirjaudu', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Etusivu' })).toBeVisible()
}
