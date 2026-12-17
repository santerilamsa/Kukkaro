import { describe, expect, it } from 'vitest'
import type { PurchasedProduct } from './purchaseHistory'
import { estimateShoppingList } from './shoppingEstimate'

const product = (name: string, estimatedPrice: number): PurchasedProduct => ({
  key: name.toLowerCase(),
  name,
  categoryId: null,
  times: 3,
  lastDate: '2026-12-10',
  intervalDays: 7,
  typicalQuantity: 1,
  estimatedPrice,
  weekly: true,
})

const history = [product('Pirkka maito 1 l', 1.2), product('Atria nauta jauheliha 17% 400g', 3.99)]

describe('kauppalistan hinta-arvio', () => {
  it('laskee rivin hinnan ostohistorian hinta-arviosta ja summaa rivit', () => {
    const r = estimateShoppingList(history, [
      { nimi: 'Pirkka maito 1 l', maara: 3 },
      { nimi: 'Atria nauta jauheliha 17% 400g', maara: 1 },
    ])
    expect(r.rivit.map((x) => x.hinta)).toEqual([3.6, 3.99])
    expect(r).toMatchObject({ yhteensa: 7.59, ilmanHintaa: [], yli: null })
  })

  it('tunnistaa tuotteen kirjainkoosta ja tekstintunnistuksen kirjoitusvirheistä huolimatta', () => {
    const r = estimateShoppingList(history, [{ nimi: 'pirkka MAITO 1 l', maara: 1 }])
    expect(r.rivit[0]).toMatchObject({ tuote: 'Pirkka maito 1 l', hinta: 1.2 })
  })

  it('jättää hinnan tyhjäksi tuotteelta, jota ei ole ostettu, eikä laske sitä summaan', () => {
    const r = estimateShoppingList(history, [
      { nimi: 'Pirkka maito 1 l', maara: 1 },
      { nimi: 'Kaurahiutale', maara: 2 },
    ])
    expect(r.rivit[1]).toMatchObject({ tuote: null, hinta: null })
    expect(r).toMatchObject({ yhteensa: 1.2, ilmanHintaa: ['Kaurahiutale'] })
  })

  it('ei sekoita eri kokoja tai eri tuotteita keskenään', () => {
    const r = estimateShoppingList(history, [{ nimi: 'Pirkka maito 2 l', maara: 1 }])
    expect(r.rivit[0].hinta).toBeNull()
  })

  it('kertoo budjetin ylityksen euroina, ja sen puuttuessa tai alittuessa null', () => {
    const items = [{ nimi: 'Pirkka maito 1 l', maara: 10 }]
    expect(estimateShoppingList(history, items, 10).yli).toBe(2)
    expect(estimateShoppingList(history, items, 12).yli).toBeNull()
    expect(estimateShoppingList(history, items, 50).yli).toBeNull()
    expect(estimateShoppingList(history, items).yli).toBeNull()
  })

  it('pyöristää summan senttiin, vaikka määrä olisi murto-osa', () => {
    const r = estimateShoppingList(history, [{ nimi: 'Pirkka maito 1 l', maara: 0.333 }])
    expect(r.rivit[0].hinta).toBe(0.4)
  })
})
