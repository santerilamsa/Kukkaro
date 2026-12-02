import { expect, test, type Page } from '@playwright/test'
import { makePdf } from '../src/lib/bank/testPdf'
import { hasCredentials, login, skipReason } from './helpers'

/*
 * Keksitty tiliote. Vuosi 2001, jottei se sekoitu oikeisiin tietoihin; testi koskee
 * ja siivoaa vain tämän tiliotteen ja säännön ZZTESTI KIOSKI.
 */
const ROWS = [
  'KIRJAUSPÄIVÄ 15.01.01 SALDO 31.12.00 100,00+',
  '999999000000000001 1501 ZZTESTI TYONANTAJA 1 1 500,00+',
  '1501 PALKKA',
  '999999000000000002 A 1501 ZZTESTI KIOSKI POHJOINEN 2 20,00-',
  '1501 KORTTIOSTO',
  '999999000000000003 A 1501 ZZTESTI KIOSKI ETELA 3 30,00-',
  '1501 KORTTIOSTO',
  '999999000000000004 A 1501 ZZTESTI MUU 4 15,00-',
  '1501 KORTTIOSTO',
  'SALDO 31.01.01 1 535,00+',
]

const statement = {
  name: 'testitiliote.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(makePdf([ROWS.map((text, i) => [40, 800 - i * 14, text])])),
}

const KEYWORD = 'ZZTESTI KIOSKI'
const MONTH = './#/tiliote?kk=2001-01'

async function openStatement(page: Page) {
  await page.goto('./#/tiliote/tuonti')
  await page.locator('input[type=file]').setInputFiles(statement)
  await expect(page.getByText('Tapahtumat täsmäävät tiliotteen saldoihin.')).toBeVisible()
}

async function openMonth(page: Page) {
  await page.goto(MONTH)
  await expect(page.getByRole('heading', { name: 'Tilimenot' })).toBeVisible()
  await expect(page.getByText('Ladataan…')).toHaveCount(0)
}

const category = (page: Page, payee: string) => page.getByLabel(new RegExp(`^Kategoria: ${payee},`))
const chosen = (page: Page, payee: string) => category(page, payee).locator('option:checked')

const importButton = (page: Page) => page.getByRole('button', { name: 'Poista tiliote 15.1.2001 – 15.1.2001' })
const ruleButton = (page: Page) => page.getByRole('button', { name: `Poista sääntö ${KEYWORD}`, exact: true })

/** Poistaa testin tiliotteen ja säännön, jos ne ovat tilillä */
async function removeTestData(page: Page) {
  const accept = (dialog: { accept: () => Promise<void> }) => dialog.accept()
  page.on('dialog', accept)
  await openMonth(page)
  for (const button of [importButton(page), ruleButton(page)]) {
    if ((await button.count()) === 0) continue
    await button.click()
    await expect(button).toHaveCount(0)
  }
  page.off('dialog', accept)
}

test.describe('tiliotteen tuonti, korjaus ja poisto', () => {
  test.skip(!hasCredentials, skipReason)

  test.beforeEach(async ({ page }) => {
    await login(page)
    // Aiemmin kesken jäänyt ajo ei saa vaikuttaa tulokseen
    await removeTestData(page)
  })

  test.afterEach(async ({ page }) => {
    await removeTestData(page)
  })

  test('tiliotteen koko polku', async ({ page }) => {
    await test.step('tuo tiliote', async () => {
      await openStatement(page)
      await expect(page.getByRole('main')).toContainText('65,00')
      await page.getByRole('button', { name: 'Tallenna tapahtumat' }).click()
      await expect(page.getByText('Tallennettiin 4 uutta tapahtumaa.')).toBeVisible()
    })

    await test.step('sama tiliote ei tallennu kahdesti', async () => {
      await openStatement(page)
      await page.getByRole('button', { name: 'Tallenna tapahtumat' }).click()
      await expect(page.getByText('Kaikki tapahtumat oli jo tallennettu aiemmin.')).toBeVisible()
    })

    await test.step('korjaa kategoria ja tallenna sääntö', async () => {
      await openMonth(page)
      await category(page, 'ZZTESTI KIOSKI POHJOINEN').selectOption({ label: 'Viihde' })
      const offer = page.locator('.rule-offer')
      await offer.getByRole('textbox').fill(KEYWORD)
      await offer.getByRole('button', { name: 'Tallenna sääntö' }).click()
      await expect(offer).toContainText('Kategoria asetettu: 2 tapahtumaa.')
    })

    await test.step('korjaukset säilyvät sivun päivityksessä', async () => {
      await page.reload()
      await expect(chosen(page, 'ZZTESTI KIOSKI POHJOINEN')).toHaveText('Viihde')
      await expect(chosen(page, 'ZZTESTI KIOSKI ETELA')).toHaveText('Viihde')
      await expect(chosen(page, 'ZZTESTI MUU')).toHaveText('Luokittelematta')
    })

    await test.step('poiston voi perua', async () => {
      page.once('dialog', (dialog) => dialog.dismiss())
      await importButton(page).click()
      await expect(category(page, 'ZZTESTI MUU')).toBeVisible()
    })

    await test.step('poista tiliote', async () => {
      page.once('dialog', (dialog) => dialog.accept())
      await importButton(page).click()
      await expect(page.getByText('Tiliote poistettu (4 tapahtumaa).')).toBeVisible()
      await expect(importButton(page)).toHaveCount(0)
    })

    await test.step('sääntö vaikuttaa seuraavaan tuontiin', async () => {
      await openStatement(page)
      const rows = page.locator('.bank-row').filter({ hasText: KEYWORD })
      await expect(rows).toHaveCount(2)
      for (const row of await rows.all()) await expect(row).toContainText('Viihde')
    })
  })
})
