import { describe, expect, it } from 'vitest'
import { purchaseHistory, weeklyStaples } from './purchaseHistory'
import type { Receipt, ReceiptItem } from './receipts'

const item = (name: string, price: number, extra: Partial<ReceiptItem> = {}): ReceiptItem => ({
  name,
  category_id: null,
  quantity: 1,
  price,
  discount_amount: 0,
  discount_percent: null,
  ...extra,
})

let id = 0
const receipt = (date: string, ...items: ReceiptItem[]): Receipt => ({
  id: String(++id),
  store: 'Lidl',
  purchased_on: date,
  total: 0,
  source: 'manual',
  kind: 'receipt',
  receipt_items: items,
})

const TODAY = '2026-12-16'
const milkOn = (...dates: string[]) => dates.map((d) => receipt(d, item('Maito', 1.2)))

describe('ostohistoria', () => {
  it('yhdestä ostokerrasta ei lasketa ostoväliä', () => {
    const [p] = purchaseHistory(milkOn('2026-12-10'), TODAY)
    expect(p).toMatchObject({ name: 'Maito', times: 1, lastDate: '2026-12-10', intervalDays: null, weekly: false })
  })

  it('saman päivän ostot ovat yksi kerta, ja määrät lasketaan yhteen', () => {
    const receipts = [
      receipt('2026-12-10', item('Maito', 1.2), item('maito', 2.4, { quantity: 2 })),
      receipt('2026-12-10', item('Maito', 1.2)),
    ]
    const [p] = purchaseHistory(receipts, TODAY)
    expect(p).toMatchObject({ times: 1, typicalQuantity: 4, intervalDays: null })
  })

  it('ostoväli ja määrä ovat mediaaneja, joten yksittäinen poikkeama ei vääristä', () => {
    const receipts = [
      ...milkOn('2026-10-01', '2026-11-25', '2026-12-02'),
      receipt('2026-12-09', item('Maito', 12, { quantity: 10 })),
    ]
    const [p] = purchaseHistory(receipts, TODAY)
    expect(p).toMatchObject({ times: 4, intervalDays: 7, typicalQuantity: 1 })
  })

  it('hinta-arvio on viiden viimeisen oston mediaani ilman alennusta', () => {
    const prices = [9, 1, 1.1, 1.2, 1.3, 1.4]
    const receipts = prices.map((price, i) => receipt(`2026-11-0${i + 1}`, item('Maito', price)))
    receipts.push(receipt('2026-11-07', item('Maito', 0.6, { discount_amount: 0.6 })))
    // viisi viimeistä: 1,10 1,20 1,30 1,40 ja 1,20 (alennus lisätty takaisin)
    expect(purchaseHistory(receipts, TODAY)[0].estimatedPrice).toBe(1.2)
  })

  it('kilohintaisen tuotteen arvio on kilohinta', () => {
    const [p] = purchaseHistory([receipt('2026-12-01', item('Banaani', 1.5, { quantity: 0.75 }))], TODAY)
    expect(p).toMatchObject({ estimatedPrice: 2, typicalQuantity: 0.75 })
  })

  it('ohittaa nimettömät rivit ja rivit, joiden hinta ei ole positiivinen', () => {
    const receipts = [receipt('2026-12-01', item(' ', 1), item('Pantti', -0.4), item('Ilmainen', 0))]
    expect(purchaseHistory(receipts, TODAY)).toEqual([])
  })

  it('tuoteryhmä otetaan viimeisimmästä ostosta, jolla se on', () => {
    const receipts = [
      receipt('2026-11-01', item('Lohi', 8, { category_id: 'vanha' })),
      receipt('2026-11-08', item('Lohi', 8, { category_id: 'kala' })),
      receipt('2026-11-15', item('Lohi', 8)),
    ]
    expect(purchaseHistory(receipts, TODAY)[0].categoryId).toBe('kala')
  })
})

describe('nimien yhdistäminen', () => {
  it('laskee tekstintunnistuksen eri tavoin kirjoittamat nimet yhdeksi tuotteeksi', () => {
    const receipts = [
      receipt('2026-12-01', item('PohjolanMeijer rasvaton', 0.74)),
      receipt('2026-12-08', item('Pohjolanmeijeri rasvaton', 0.76)),
      receipt('2026-12-15', item('PohjolanMeijer rasvaton', 0.78)),
    ]
    const history = purchaseHistory(receipts, TODAY)
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({ name: 'PohjolanMeijer rasvaton', times: 3, intervalDays: 7, weekly: true })
  })
})

describe('viikoittaiset ostokset', () => {
  const names = (receipts: Receipt[]) => weeklyStaples(purchaseHistory(receipts, TODAY)).map((p) => p.name)

  it('vaatii vähintään kolme ostokertaa noin viikon välein', () => {
    expect(names(milkOn('2026-11-25', '2026-12-02', '2026-12-09'))).toEqual(['Maito'])
    expect(names(milkOn('2026-12-02', '2026-12-09'))).toEqual([])
    expect(names(milkOn('2026-10-01', '2026-11-01', '2026-12-01'))).toEqual([])
  })

  it('pitkään ostamatta ollut tuote ei ole enää viikoittainen', () => {
    expect(names(milkOn('2026-09-01', '2026-09-08', '2026-09-15'))).toEqual([])
  })
})
