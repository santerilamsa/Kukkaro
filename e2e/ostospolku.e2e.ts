import { expect, test, type Page } from '@playwright/test'
import { hasCredentials, login, skipReason } from './helpers'

// Yksilöllinen nimi, jottei testi osu muihin kuitteihin
const store = `E2E-kauppa ${Date.now()}`
// Tämän testin kuitit, myös aiemmin kesken jääneiden ajojen
const TEST_STORE = /E2E-kauppa \d+/

/** Etusivun kuluvan kuun menot sentteinä, jottei liukulukupyöristys häiritse */
async function monthSpentCents(page: Page) {
  await page.goto('./#/')
  const value = page
    .locator('.month-summary .summary-grid > div')
    .filter({ hasText: 'Menot' })
    .locator('.summary-value')
  await expect(value).toBeVisible()
  const text = await value.innerText()
  return Math.round(Number(text.replace(/[^\d,]/g, '').replace(',', '.')) * 100)
}

const receiptLink = (page: Page) => page.getByRole('main').getByRole('link', { name: store })

async function deleteOpenReceipt(page: Page) {
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Poista', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Kuitti poistettu.')
}

/** Poistaa testin kuitit, jos niitä on tilillä */
async function removeTestReceipts(page: Page) {
  const links = page.getByRole('main').getByRole('link', { name: TEST_STORE })
  for (;;) {
    await page.goto('./#/kuitit')
    await expect(page.getByRole('heading', { name: 'Kaikki ostokset' })).toBeVisible()
    await expect(page.getByText('Ladataan…')).toHaveCount(0)
    if ((await links.count()) === 0) return
    await links.first().click()
    await deleteOpenReceipt(page)
  }
}

test.describe('kuitin lisäys, muokkaus ja poisto', () => {
  test.skip(!hasCredentials, skipReason)

  test.beforeEach(async ({ page }) => {
    await login(page)
    // Keskeytetty ajo ei ehdi siivota jälkiään
    await removeTestReceipts(page)
  })

  // Jos testi kaatuu kesken, luotu kuitti ei jää tilille
  test.afterEach(async ({ page }) => {
    await removeTestReceipts(page)
  })

  test('etusivun summa seuraa muutoksia', async ({ page }) => {
    const before = await monthSpentCents(page)

    await test.step('lisää 10 €:n kuitti', async () => {
      await page.goto('./#/lisaa')
      await page.getByRole('combobox', { name: 'Kauppa' }).fill(store)
      await page.getByRole('combobox', { name: 'Tuote 1' }).fill('E2E-tuote')
      await page.getByRole('textbox', { name: 'Hinta €/kpl' }).fill('10')
      await page.getByRole('button', { name: 'Tallenna kuitti' }).click()
      await expect(page.getByRole('status')).toHaveText('Kuitti tallennettu.')
      await expect(receiptLink(page)).toContainText('10,00')
      expect(await monthSpentCents(page)).toBe(before + 1000)
    })

    await test.step('muokkaa hinnaksi 15 €', async () => {
      await page.goto('./#/kuitit')
      await receiptLink(page).click()
      await page.getByRole('textbox', { name: 'Hinta €/kpl' }).fill('15')
      await page.getByRole('button', { name: 'Tallenna muutokset' }).click()
      await expect(page.getByRole('status')).toHaveText('Muutokset tallennettu.')
      await expect(receiptLink(page)).toContainText('15,00')
      expect(await monthSpentCents(page)).toBe(before + 1500)
    })

    await test.step('poista kuitti', async () => {
      await page.goto('./#/kuitit')
      await receiptLink(page).click()
      await deleteOpenReceipt(page)
      await expect(receiptLink(page)).toHaveCount(0)
      expect(await monthSpentCents(page)).toBe(before)
    })
  })
})
