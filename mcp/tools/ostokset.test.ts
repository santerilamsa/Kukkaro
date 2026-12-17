import { describe, expect, it } from 'vitest'
import { shoppingData } from '../testData'
import { haeBudjetti, haeOstohistoria } from './ostokset'

const TODAY = '2026-12-16'

describe('hae_ostohistoria', () => {
  it('palauttaa tuotteet ryhmän nimellä, useimmin ostettu ensin', () => {
    const result = haeOstohistoria(shoppingData(), {}, TODAY)
    expect(result).toMatchObject({ kuitteja: 3, ajalta: { alku: '2026-11-30', loppu: '2026-12-14' }, loytyi: 2 })
    expect(result.tuotteet[0]).toEqual({
      nimi: 'Maito',
      ryhma: 'Maitotuotteet',
      ostokertoja: 3,
      viimeksi: '2026-12-14',
      vali_paivina: 7,
      tyypillinen_maara: 1,
      hinta_arvio: 1.2,
      viikoittainen: true,
    })
  })

  it('rajaa viikoittaisiin, ryhmään ja nimeen', () => {
    const names = (args: Parameters<typeof haeOstohistoria>[1]) =>
      haeOstohistoria(shoppingData(), args, TODAY).tuotteet.map((t) => t.nimi)
    expect(names({ vain_viikoittaiset: true })).toEqual(['Maito'])
    expect(names({ ryhma: 'kala' })).toEqual(['Lohifilee'])
    expect(names({ haku: 'MAI' })).toEqual(['Maito'])
  })

  it('rajaus näytettävien määrään ei muuta löytyneiden määrää', () => {
    const result = haeOstohistoria(shoppingData(), { raja: 1 }, TODAY)
    expect(result).toMatchObject({ loytyi: 2, tuotteet: [{ nimi: 'Maito' }] })
  })

  it('tuntematon ryhmä on virhe, jossa luetellaan vaihtoehdot', () => {
    expect(() => haeOstohistoria(shoppingData(), { ryhma: 'Elektroniikka' }, TODAY)).toThrow('Kala, Maitotuotteet')
  })

  it('kertoo, jos kuitteja ei näy lainkaan', () => {
    const result = haeOstohistoria({ receipts: [], categories: [], budget: null }, {}, TODAY)
    expect(result).toMatchObject({ kuitteja: 0, ajalta: null, tuotteet: [] })
    expect(result.huom).toContain('lukijatili')
  })
})

describe('hae_budjetti', () => {
  it('laskee kuluvan kuun käytetyn ja jäljellä olevan summan kuiteista', () => {
    // joulukuun kuitit: 1,20 + 1,20 + 8,00; marraskuun kuitti ei kuulu mukaan
    expect(haeBudjetti(shoppingData(), TODAY)).toEqual({
      kuukausi: '2026-12',
      budjetti: 300,
      kaytetty: 10.4,
      jaljella: 289.6,
      paivia_jaljella: 16,
      per_paiva: 18.1,
    })
  })

  it('ilman budjettia kertoo vain käytetyn summan', () => {
    expect(haeBudjetti({ ...shoppingData(), budget: null }, TODAY)).toEqual({
      kuukausi: '2026-12',
      budjetti: null,
      kaytetty: 10.4,
    })
  })
})
