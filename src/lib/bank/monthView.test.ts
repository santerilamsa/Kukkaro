import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchTransactions, setTransactionCategory, type SavedTransaction, type SpendingCategory } from './bankData'
import { bankMonth, latestMonth } from './monthView'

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
    for (const name of ['select', 'order', 'range', 'update', 'eq', 'single']) {
      query[name] = (...args: unknown[]) => (calls.push([name, ...args]), query)
    }
    db.from.mockReset().mockReturnValue(query)
  }

  beforeEach(() => server({ data: null, error: null }))

  it('muuntaa rivit sovelluksen muotoon', async () => {
    server({
      data: [{ id: 'a', paid_on: '2026-11-02', amount: '-4.18', counterparty: 'K', message: null, category_id: null }],
      error: null,
      count: 1,
    })
    expect(await fetchTransactions()).toEqual([
      { id: 'a', paidOn: '2026-11-02', amount: -4.18, counterparty: 'K', message: null, categoryId: null },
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

  it('välittää virheen', async () => {
    server({ data: null, error: { message: 'katkos' } })
    await expect(setTransactionCategory('a', null)).rejects.toThrow('katkos')
  })
})
