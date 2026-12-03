import { describe, expect, it } from 'vitest'
import type { SavedTransaction, SpendingCategory } from './bankData'
import { findRecurring, monthlyTotal } from './recurring'

const categories: SpendingCategory[] = [
  { id: 'tilaukset', name: 'Tilaukset', kind: 'expense' },
  { id: 'siirrot', name: 'Omat siirrot', kind: 'transfer' },
]

let n = 0
const tx = (paidOn: string, amount: number, counterparty: string, categoryId: string | null = null): SavedTransaction => ({
  id: String(n++),
  paidOn,
  amount,
  counterparty,
  message: null,
  categoryId,
  importId: 'i',
})

const monthly = (payee: string, amounts: number[], category: string | null = null, day = '05') =>
  amounts.map((a, i) => tx(`2026-${String(11 - amounts.length + 1 + i).padStart(2, '0')}-${day}`, a, payee, category))

describe('findRecurring', () => {
  it('tunnistaa kolme kertaa kuukausittain toistuneen maksun', () => {
    expect(findRecurring(monthly('SUORATOISTO', [-9.99, -9.99, -9.99]), categories)).toEqual([
      {
        counterparty: 'SUORATOISTO',
        categoryId: null,
        amount: 9.99,
        count: 3,
        firstDate: '2026-09-05',
        lastDate: '2026-11-05',
        previousAmount: null,
        amounts: [9.99, 9.99, 9.99],
        active: true,
      },
    ])
  })

  it('vaatii kolme kertaa, mutta Tilaukset-kategorialle riittää kaksi', () => {
    expect(findRecurring(monthly('LASKU', [-20, -20]), categories)).toEqual([])
    expect(findRecurring(monthly('LASKU', [-20, -20], 'tilaukset'), categories)).toHaveLength(1)
  })

  it('kertoo hinnan muutoksen', () => {
    const [r] = findRecurring(monthly('PALVELU', [-10, -10, -11.5]), categories)
    expect(r).toMatchObject({ amount: 11.5, previousAmount: 10, count: 3 })
  })

  it('erottaa saman saajan kaksi eri hintaista tilausta', () => {
    const list = [...monthly('SOVELLUSKAUPPA', [-2.99, -2.99, -2.99]), ...monthly('SOVELLUSKAUPPA', [-12, -12, -12], null, '20')]
    expect(findRecurring(list, categories).map((r) => r.amount)).toEqual([12, 2.99])
  })

  it('ei pidä tiheitä ruokaostoksia toistuvina', () => {
    const dates = ['09-03', '09-10', '09-24', '10-02', '10-09', '10-30', '11-04', '11-28']
    expect(findRecurring(dates.map((d) => tx(`2026-${d}`, -25, 'RUOKAKAUPPA')), categories)).toEqual([])
  })

  it('ei poimi tilausta tiheän kaupan sattumalta samankokoisista ostoksista', () => {
    const regular = monthly('KAUPPA', [-24, -26.5, -23.2, -25.1])
    const others = ['08-12', '08-26', '09-12', '09-26', '10-12', '10-26', '11-12'].map((d) => tx(`2026-${d}`, -70, 'KAUPPA'))
    expect(findRecurring([...regular, ...others], categories).filter((r) => r.amount < 50)).toEqual([])
  })

  it('ei laske tuloja eikä omia siirtoja', () => {
    const list = [...monthly('TYÖNANTAJA', [2000, 2000, 2000]), ...monthly('SÄÄSTÖTILI', [-100, -100, -100], 'siirrot')]
    expect(findRecurring(list, categories)).toEqual([])
  })

  it('merkitsee päättyneeksi, jos uutta veloitusta ei tullut', () => {
    const list = [
      ...monthly('VANHA', [-30, -30, -30]).map((t) => ({ ...t, paidOn: t.paidOn.replace('2026', '2025') })),
      ...monthly('UUSI', [-5, -5, -5]),
    ]
    const found = findRecurring(list, categories)
    expect(found.map((r) => [r.counterparty, r.active])).toEqual([
      ['UUSI', true],
      ['VANHA', false],
    ])
    expect(monthlyTotal(found)).toBe(5)
  })

  it.each(['2026-11-20', '2026-11-08', '2026-09-18'])('säilyy, vaikka samalle saajalle tulee ylimääräinen veloitus %s', (extra) => {
    const list = ['07-05', '08-05', '09-05', '10-05', '11-05'].map((d) => tx(`2026-${d}`, -9.99, 'PALVELU'))
    const found = findRecurring([...list, tx(extra, -9.99, 'PALVELU')], categories)
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ count: 5, firstDate: '2026-07-05', lastDate: '2026-11-05', active: true })
  })

  it('katkeaa väliin jääneeseen kuukauteen', () => {
    const list = ['06-05', '08-05', '09-05', '10-05'].map((d) => tx(`2026-${d}`, -8, 'KERHO'))
    expect(findRecurring(list, categories)[0]).toMatchObject({ count: 3, firstDate: '2026-08-05' })
  })
})
