import { describe, expect, it } from 'vitest'
import type { SpendingCategory } from './bankData'
import { buildPreview, totalsOfTransactions } from './preview'

// Keksitty aineisto
const lines = [
  'KIRJAUSPÄIVÄ 02.11.26 SALDO 30.10.26 100,00+',
  '261102390000000001 0211 ESIMERKKI OY 1 500,00+',
  '0211 PALKKA',
  '261102390000000002 A 3110 K MARKET ESIMERKKI 2 4,18-',
  '0111 KORTTIOSTO',
  '261102390000000003 A 0211 TUNTEMATON FIRMA 3 10,00-',
  '0211 TILISIIRTO',
  '261102390000000004 A 0211 SÄÄSTÖTILI 4 50,00-',
  '0211 TILISIIRTO',
]

const categories: SpendingCategory[] = [
  { id: '1', name: 'Ruoka', kind: 'expense' },
  { id: '2', name: 'Tulot', kind: 'income' },
  { id: '3', name: 'Omat siirrot', kind: 'transfer' },
]

describe('buildPreview', () => {
  it('luokittelee tapahtumat ja kertoo aikavälin', () => {
    const preview = buildPreview(lines, [{ keyword: 'säästötili', category: 'Omat siirrot' }])
    expect(preview.transactions.map((t) => t.category)).toEqual(['Tulot', 'Ruoka', null, 'Omat siirrot'])
    expect(preview).toMatchObject({ firstDate: '2026-10-31', lastDate: '2026-11-02', reconciled: null })
  })

  it('kertoo täsmäytyksen tuloksen', () => {
    expect(buildPreview([...lines, 'SALDO 30.11.26 535,82+'], []).reconciled).toBe(true)
    expect(buildPreview([...lines, 'SALDO 30.11.26 1,00+'], []).reconciled).toBe(false)
  })

  it('hylkää muun tiedoston', () => {
    expect(() => buildPreview(['Lasku', 'Yhteensä 10,00'], [])).toThrow('S-Pankin')
  })
})

describe('totalsOfTransactions', () => {
  it('jättää omat siirrot pois menoista', () => {
    const { transactions } = buildPreview(lines, [{ keyword: 'säästötili', category: 'Omat siirrot' }])
    expect(totalsOfTransactions(transactions, categories)).toEqual({ expenses: 14.18, income: 500, uncategorized: 1 })
  })

  it('vähentää kaupan hyvityksen menoista', () => {
    const { transactions } = buildPreview(
      [...lines.slice(0, 5), '261102390000000005 A 0211 K MARKET ESIMERKKI 3 1,18+', '0211 KORTTIOSTO'],
      [],
    )
    expect(totalsOfTransactions(transactions, categories)).toMatchObject({ expenses: 3, income: 500 })
  })
})
