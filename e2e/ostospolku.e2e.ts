import { expect, test, type Page } from '@playwright/test'

// Testitilin tunnukset tulevat ympäristömuuttujista, niitä ei kirjoiteta koodiin
const email = process.env.E2E_EMAIL
const password = process.env.E2E_PASSWORD

// Yksilöllinen nimi: testi koskee ja siivoaa vain itse luomaansa kuittia
const store = `E2E-kauppa ${Date.now()}`

async function login(page: Page) {
  await page.goto('./')
  await page.getByLabel('Sähköposti').fill(email!)
  await page.getByLabel('Salasana').fill(password!)
  await page.getByRole('button', { name: 'Kirjaudu', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Etusivu' })).toBeVisible()
}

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

test.describe('kuitin lisäys, muokkaus ja poisto', () => {
  test.skip(!email || !password, 'Aseta ympäristömuuttujat E2E_EMAIL ja E2E_PASSWORD')

  let needsCleanup = false

  // Jos testi kaatuu kesken, luotu kuitti ei jää tilille
  test.afterEach(async ({ page }) => {
    if (!needsCleanup) return
    await page.goto('./#/kuitit')
    await expect(page.getByRole('heading', { name: 'Kaikki ostokset' })).toBeVisible()
    const link = receiptLink(page)
    const found = await link.waitFor({ timeout: 5000 }).then(
      () => true,
      () => false,
    )
    if (!found) return
    await link.click()
    await deleteOpenReceipt(page)
  })

  test('etusivun summa seuraa muutoksia', async ({ page }) => {
    await login(page)
    const before = await monthSpentCents(page)

    await test.step('lisää 10 €:n kuitti', async () => {
      await page.goto('./#/lisaa')
      await page.getByRole('combobox', { name: 'Kauppa' }).fill(store)
      await page.getByRole('combobox', { name: 'Tuote 1' }).fill('E2E-tuote')
      await page.getByRole('textbox', { name: 'Hinta €/kpl' }).fill('10')
      needsCleanup = true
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
      needsCleanup = false
      await expect(receiptLink(page)).toHaveCount(0)
      expect(await monthSpentCents(page)).toBe(before)
    })
  })
})
