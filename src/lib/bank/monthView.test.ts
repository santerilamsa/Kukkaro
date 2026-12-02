import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteImport, fetchImports, fetchTransactions, setTransactionCategory, type SavedTransaction, type SpendingCategory } from './bankData'
import { bankMonth, importSummaries, latestMonth } from './monthView'

const db = vi.hoisted(() => ({ from: vi.fn() }))

vi.mock('../supabase', () => ({ supabase: db }))

const categories: SpendingCategory[] = [
  { id: 'ruoka', name: 'Ruoka', kind: 'expense' },
  { id: 'liikenne', name: 'Liikenne', kind: 'expense' },
  { id: 'tulot', name: 'Tulot', kind: 'income' },
  { id: 'siirrot', name: 'Omat siirrot', kind: 'transfer' },
]

let n = 0
const tx = (paidOn: string, amount: number, categoryId: string | null): SavedTransaction => ({
  id: String(n++),
  paidOn,
  amount,
  counterparty: 'Esimerkki',
  message: null,
  categoryId,
  importId: 'tuonti',
})

const all = [
  tx('2026-11-30', -10.1, 'ruoka'),
  tx('2026-11-20', -20.2, 'ruoka'),
  tx('2026-11-19', 5, 'ruoka'), // hyvitys
  tx('2026-11-10', -50, 'liikenne'),
  tx('2026-11-09', -7, null),
  tx('2026-11-08', 3, null),
  tx('2026-11-05', -500, 'siirrot'),
  tx('2026-11-01', 2000, 'tulot'),
  tx('2026-10-31', -99, 'ruoka'),
]

describe('bankMonth', () => {
  const month = bankMonth(all, categories, '2026-11')

  it('laskee vain valitun kuukauden menot ja tulot', () => {
    expect(month.transactions).toHaveLength(8)
    expect(month).toMatchObject({ expenses: 82.3, income: 2003, uncategorized: 2 })
  })

  it('ryhmittelee menot kategorioittain ilman siirtoja ja tuloja', () => {
    expect(month.categoryRows.map((r) => [r.name, r.spent])).toEqual([
      ['Liikenne', 50],
      ['Ruoka', 25.3],
      ['Luokittelematta', 7],
    ])
    expect(month.categoryRows.reduce((s, r) => s + r.spent, 0)).toBeCloseTo(month.expenses)
  })

  it('erittelee kategorian saajat suurimmasta pienimpään ja vähentää hyvitykset', () => {
    const named = (id: string, paidOn: string, amount: number, counterparty: string) => ({
      ...tx(paidOn, amount, 'ruoka'),
      id,
      counterparty,
    })
    const [row] = bankMonth(
      [
        named('a', '2026-11-02', -10.1, 'KAUPPA A'),
        named('b', '2026-11-09', -20.2, 'Kauppa A'),
        named('c', '2026-11-05', -50, 'KAUPPA B'),
        named('d', '2026-11-06', 5, 'KAUPPA B'),
        named('e', '2026-10-06', -99, 'KAUPPA B'),
      ],
      categories,
      '2026-11',
    ).categoryRows
    expect(row.payees.map((p) => [p.name, p.spent, p.transactions.map((t) => t.id)])).toEqual([
      ['KAUPPA B', 45, ['d', 'c']],
      ['Kauppa A', 30.3, ['b', 'a']],
    ])
    expect(row.items).toBe(4)
  })

  it('ei sisällytä luokittelemattomiin saapuneita rahoja', () => {
    const row = month.categoryRows.find((r) => r.id === null)!
    expect(row.payees.flatMap((p) => p.transactions.map((t) => t.amount))).toEqual([-7])
  })

  it('kertoo tuonnin tapahtumien määrän ja aikavälin', () => {
    const imports = [
      { id: 'tuonti', importedAt: '2026-12-02T10:00:00Z' },
      { id: 'tyhjä', importedAt: '2026-12-01T10:00:00Z' },
    ]
    expect(importSummaries(imports, all)).toEqual([
      { ...imports[0], count: 9, firstDate: '2026-10-31', lastDate: '2026-11-30' },
    ])
  })

  it('löytää uusimman kuukauden', () => {
    expect(latestMonth([...all].reverse())).toBe('2026-11')
    expect(latestMonth([])).toBeNull()
  })
})

describe('tietokantakutsut', () => {
  const calls: unknown[][] = []
  function server(result: { data: unknown; error: { message: string } | null; count?: number }) {
    calls.length = 0
    const query: Record<string, unknown> = {
      then: (resolve: (v: unknown) => void) => resolve(result),
    }
    for (const name of ['select', 'order', 'range', 'update', 'delete', 'eq', 'single']) {
      query[name] = (...args: unknown[]) => (calls.push([name, ...args]), query)
    }
    db.from.mockReset().mockReturnValue(query)
  }

  beforeEach(() => server({ data: null, error: null }))

  it('muuntaa rivit sovelluksen muotoon', async () => {
    server({
      data: [{ id: 'a', paid_on: '2026-11-02', amount: '-4.18', counterparty: 'K', message: null, category_id: null, import_id: 't' }],
      error: null,
      count: 1,
    })
    expect(await fetchTransactions()).toEqual([
      { id: 'a', paidOn: '2026-11-02', amount: -4.18, counterparty: 'K', message: null, categoryId: null, importId: 't' },
    ])
  })

  it('merkitsee korjauksen käsin tehdyksi', async () => {
    await setTransactionCategory('a', 'ruoka')
    expect(calls).toContainEqual(['update', { category_id: 'ruoka', category_source: 'manual' }])
    expect(calls).toContainEqual(['eq', 'id', 'a'])
  })

  it('tyhjentää myös lähteen, kun kategoria poistetaan', async () => {
    await setTransactionCategory('a', null)
    expect(calls).toContainEqual(['update', { category_id: null, category_source: null }])
  })

  it('muuntaa tuonnit sovelluksen muotoon', async () => {
    server({ data: [{ id: 't', imported_at: '2026-12-02T10:00:00Z' }], error: null })
    expect(await fetchImports()).toEqual([{ id: 't', importedAt: '2026-12-02T10:00:00Z' }])
  })

  it('poistaa vain valitun tuonnin', async () => {
    await deleteImport('t')
    expect(db.from).toHaveBeenCalledWith('bank_imports')
    expect(calls.map((c) => c[0])).toEqual(['delete', 'eq', 'select', 'single'])
    expect(calls).toContainEqual(['eq', 'id', 't'])
  })

  it('kertoo, jos poisto ei onnistunut', async () => {
    server({ data: null, error: { message: 'katkos' } })
    await expect(deleteImport('t')).rejects.toThrow('katkos')
  })

  it('välittää virheen', async () => {
    server({ data: null, error: { message: 'katkos' } })
    await expect(setTransactionCategory('a', null)).rejects.toThrow('katkos')
  })
})
