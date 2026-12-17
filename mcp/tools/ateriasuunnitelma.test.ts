import { describe, expect, it } from 'vitest'
import { memoryMealPlans, shoppingData } from '../testData'
import { arvioiKauppalista, tallennaAteriasuunnitelma } from './ateriasuunnitelma'

const TODAY = '2026-12-16'
const plan = {
  otsikko: 'Viikon ruoat',
  henkilomaara: 2,
  budjetti: 5,
  ateriat: [{ nimi: 'Maitokeitto', kuvaus: 'Nopea' }, { nimi: 'Lohta uunissa' }],
  kauppalista: [
    { nimi: 'maito', maara: 2 },
    { nimi: 'Lohifilee', maara: 1 },
    { nimi: 'Kaurahiutale', maara: 1, yksikko: 'pkt' },
  ],
}

describe('arvioi_kauppalista', () => {
  it('laskee hinnat ostohistoriasta ja kertoo hinnattomat sekä ylityksen', () => {
    const r = arvioiKauppalista(shoppingData(), { kauppalista: plan.kauppalista, budjetti: 5 }, TODAY)
    expect(r.rivit.map((x) => [x.nimi, x.hinta_arvio])).toEqual([['maito', 2.4], ['Lohifilee', 8], ['Kaurahiutale', null]])
    expect(r).toMatchObject({ arvio_yhteensa: 10.4, ilman_hintaa: ['Kaurahiutale'], yli_budjetin: 5.4 })
  })

  it('ei kerro ylitystä ilman budjettia', () => {
    const r = arvioiKauppalista(shoppingData(), { kauppalista: plan.kauppalista }, TODAY)
    expect(r.yli_budjetin).toBeNull()
  })
})

describe('tallenna_ateriasuunnitelma', () => {
  it('tallentaa luonnoksen palvelimen laskemilla hinnoilla ja palauttaa yhteenvedon', async () => {
    const store = memoryMealPlans()
    const r = await tallennaAteriasuunnitelma(shoppingData(), store, plan, TODAY)
    expect(r).toMatchObject({ tallennettu: true, luonnos: true, arvio_yhteensa: 10.4, ilman_hintaa: ['Kaurahiutale'], yli_budjetin: 5.4 })
    const [saved] = store.saved
    expect(saved).toMatchObject({ title: 'Viikon ruoat', servings: 2, budget: 5, estimatedTotal: 10.4, unpricedCount: 1, note: null })
    expect(saved.items).toEqual([
      { name: 'maito', quantity: 2, unit: null, estPrice: 2.4 },
      { name: 'Lohifilee', quantity: 1, unit: null, estPrice: 8 },
      { name: 'Kaurahiutale', quantity: 1, unit: 'pkt', estPrice: null },
    ])
    expect(saved.meals).toEqual([{ name: 'Maitokeitto', description: 'Nopea' }, { name: 'Lohta uunissa', description: null }])
  })

  it('hylkää suunnitelman, jossa on kaksi samannimistä riviä', async () => {
    const dup = { ...plan, kauppalista: [{ nimi: 'Maito', maara: 1 }, { nimi: ' maito ', maara: 1 }] }
    await expect(tallennaAteriasuunnitelma(shoppingData(), memoryMealPlans(), dup, TODAY)).rejects.toThrow('kahdesti')
  })
})
