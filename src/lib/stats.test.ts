import { describe, expect, it } from 'vitest'
import type { Receipt, ReceiptItem } from './receipts'
import {
  budgetStatus,
  categoryBreakdown,
  itemIdsOfProduct,
  lastMonths,
  percentChange,
  productHistories,
  receiptsInPeriod,
  savingsRate,
  shiftMonth,
  storeSummaries,
  totalsOf,
} from './stats'

const item = (price: number, extra: Partial<ReceiptItem> = {}): ReceiptItem => ({
  name: 'Tuote',
  category_id: null,
  quantity: 1,
  price,
  discount_amount: 0,
  discount_percent: null,
  ...extra,
})

const receipt = (date: string, items: ReceiptItem[], store: string | null = 'Lidl'): Receipt => ({
  id: `${date}-${store}`,
  store,
  purchased_on: date,
  total: items.reduce((s, i) => s + i.price, 0),
  source: 'manual',
  kind: 'receipt',
  receipt_items: items,
})

describe('kuukaudet', () => {
  it('siirtyy vuodenvaihteen yli', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(lastMonths('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })

  it('rajaa aikavälin', () => {
    const all = [receipt('2025-12-31', []), receipt('2026-11-30', []), receipt('2026-12-01', [])]
    expect(receiptsInPeriod(all, 'month', '2026-12')).toHaveLength(1)
    expect(receiptsInPeriod(all, 'year', '2026-12')).toHaveLength(2)
    expect(receiptsInPeriod(all, 'all', '2026-12')).toHaveLength(3)
  })
})

describe('summat', () => {
  it('laskee menot ja säästöt ilman liukulukuvirheitä', () => {
    const t = totalsOf([receipt('2026-12-01', [item(0.1), item(0.2, { discount_amount: 0.1 })])])
    expect(t).toEqual({ spent: 0.3, saved: 0.1, count: 1 })
    expect(savingsRate(t)).toBe(25)
  })

  it('käsittelee tyhjän datan', () => {
    expect(totalsOf([])).toEqual({ spent: 0, saved: 0, count: 0 })
    expect(savingsRate(totalsOf([]))).toBe(0)
    expect(percentChange(10, 0)).toBeNull()
    expect(percentChange(90, 100)).toBe(-10)
  })

  it('ryhmittelee tuoteryhmittäin, tuntematon ryhmä → Ei ryhmää', () => {
    const rows = categoryBreakdown(
      [receipt('2026-12-01', [item(5, { category_id: 'a' }), item(2, { category_id: 'poistettu' }), item(1)])],
      [{ id: 'a', name: 'Liha' }],
    )
    expect(rows.map((r) => [r.name, r.spent, r.items])).toEqual([
      ['Liha', 5, 1],
      ['Ei ryhmää', 3, 2],
    ])
  })

  it('yhdistää kaupan eri kirjoitusasut', () => {
    const rows = storeSummaries([
      receipt('2026-12-01', [item(1)], 'K-Market'),
      receipt('2026-12-02', [item(2)], 'k-market '),
      receipt('2026-12-03', [item(3)], 'K-Market'),
      receipt('2026-12-04', [item(9)], null),
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'K-Market', spent: 6, count: 3, lastVisit: '2026-12-03' })
  })

  it('vertaa hintoja kappalehinnoilla', () => {
    const [h] = productHistories([
      receipt('2026-12-02', [item(2.38, { name: 'Maito', quantity: 2 })]),
      receipt('2026-12-01', [item(1.29, { name: 'maito' })]),
    ])
    expect(h).toMatchObject({ min: 1.19, max: 1.29, avg: 1.24 })
    expect(h.last.date).toBe('2026-12-02')
  })
})

describe('budjetti', () => {
  it('laskee päiväbudjetin ja ennusteen kuluvalle kuulle', () => {
    expect(budgetStatus(310, 100, '2026-12', '2026-12-10')).toMatchObject({
      remaining: 210,
      daysLeft: 22,
      perDay: 9.55,
      forecast: 310,
    })
  })

  it('ei ennusta ensimmäisellä viikolla', () => {
    expect(budgetStatus(300, 50, '2026-12', '2026-12-06').forecast).toBeNull()
  })

  it('näyttää ylityksen ja nollaa päiväbudjetin', () => {
    expect(budgetStatus(100, 120, '2026-12', '2026-12-31')).toMatchObject({ remaining: -20, perDay: 0, daysLeft: 1 })
  })

  it('ei laske päiväarvoja menneelle kuulle', () => {
    expect(budgetStatus(100, 50, '2026-11', '2026-12-02')).toMatchObject({ daysLeft: null, perDay: null, forecast: null })
  })
})

describe('itemIdsOfProduct', () => {
  it('palauttaa kaikkien samannimisten rivien tunnisteet kirjainkoosta ja väleistä riippumatta', () => {
    const receipts = [
      receipt('2026-12-01', [item(1, { id: 'a', name: 'Maito' }), item(2, { id: 'b', name: 'Leipä' })]),
      receipt('2026-12-08', [item(1, { id: 'c', name: '  maito ' }), item(1, { id: 'd', name: 'MAITO' })]),
    ]
    expect(itemIdsOfProduct(receipts, 'maito')).toEqual(['a', 'c', 'd'])
  })

  it('ohittaa rivit ilman tunnistetta ja tuntemattoman tuotteen', () => {
    const receipts = [receipt('2026-12-01', [item(1, { name: 'Maito' })])]
    expect(itemIdsOfProduct(receipts, 'maito')).toEqual([])
    expect(itemIdsOfProduct(receipts, 'juusto')).toEqual([])
  })
})
