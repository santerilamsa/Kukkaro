import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exportCsv, exportJson, exportMonthXlsx } from './exportData'
import type { Receipt } from './receipts'

const receipts: Receipt[] = [
  {
    id: '1',
    store: 'Kauppa; "Keskusta"',
    purchased_on: '2026-12-01',
    total: 3.5,
    source: 'manual',
    kind: 'receipt',
    receipt_items: [
      { name: 'Jauheliha', category_id: 'a', quantity: 1, price: 3.5, discount_amount: 1.5, discount_percent: 30 },
    ],
  },
]

const xlsx = vi.hoisted(() => ({ sheets: [] as { sheet: string; data: unknown[][] }[] }))

vi.mock('./receipts', () => ({
  fetchReceipts: async () => receipts,
  fetchCategories: async () => [{ id: 'a', name: 'Liha' }],
  fetchMonthlyBudget: async () => 100,
}))

vi.mock('./bank/bankData', () => ({
  fetchBankBackup: async () => ({
    spending_categories: [],
    bank_imports: [{ id: 'i' }],
    bank_transactions: [{ id: 't' }],
    category_rules: [{ id: 'r' }],
  }),
}))

vi.mock('write-excel-file/browser', () => ({
  default: (sheets: typeof xlsx.sheets) => {
    xlsx.sheets = sheets
    return { toFile: async () => {} }
  },
}))

// Selaimen lataus korvataan, ja tiedoston sisältö otetaan talteen
let blob: Blob

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
    blob = b as Blob
    return 'blob:testi'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.stubGlobal('document', {
    createElement: () => ({ click() {}, remove() {} }),
    body: { appendChild() {} },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('vienti', () => {
  it('tekee suomalaiselle Excelille sopivan CSV:n', async () => {
    expect(await exportCsv()).toBe(1)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]) // BOM ääkkösiä varten
    const [, row] = (await blob.text()).split('\r\n')
    expect(row).toBe('2026-12-01;"Kauppa; ""Keskusta""";Kuitti;Jauheliha;Liha;1;3,5;1,5;30;3,5')
  })

  it.each([
    ['=1+1', "'=1+1"],
    ['+358', "'+358"],
    ['-10 % tarjous', "'-10 % tarjous"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['=HYPERLINK("x";"y")', `"'=HYPERLINK(""x"";""y"")"`],
    ['Maito = hyvä', 'Maito = hyvä'],
  ])('ei päästä nimeä %s Exceliin kaavana', async (name, expected) => {
    const original = receipts[0].store
    receipts[0].store = name
    try {
      await exportCsv()
      expect((await blob.text()).split('\r\n')[1]).toBe(`2026-12-01;${expected};Kuitti;Jauheliha;Liha;1;3,5;1,5;30;3,5`)
    } finally {
      receipts[0].store = original
    }
  })

  it('kirjoittaa Excelin päivän UTC-keskiyönä ja summat lukuina', async () => {
    expect(await exportMonthXlsx('2026-12')).toBe(1)
    const items = xlsx.sheets.find((s) => s.sheet === 'Tuotteet')!.data
    const [date, , , category, , price] = items[1] as { value: unknown }[]
    expect((date.value as Date).toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(category).toBe('Liha')
    expect(price.value).toBe(3.5)
  })

  it('ottaa varmuuskopioon myös tiliotetiedot', async () => {
    expect(await exportJson()).toBe(1)
    expect(JSON.parse(await blob.text())).toMatchObject({
      monthly_budget: 100,
      bank_imports: [{ id: 'i' }],
      bank_transactions: [{ id: 't' }],
      category_rules: [{ id: 'r' }],
    })
  })

  it('jättää muiden kuukausien ostokset pois', async () => {
    expect(await exportMonthXlsx('2026-11')).toBe(0)
  })
})
