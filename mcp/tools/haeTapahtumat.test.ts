import { describe, expect, it } from 'vitest'
import { testData } from '../testData'
import { haeTapahtumat } from './haeTapahtumat'

const data = testData()

describe('haeTapahtumat', () => {
  it('palauttaa uusimmat ensin ja laskee summan sentteinä', () => {
    const result = haeTapahtumat(data, {})
    expect(result.loytyi).toBe(3)
    expect(result.tapahtumat.map((t) => t.paiva)).toEqual(['2026-11-03', '2026-11-02', '2026-10-31'])
    expect(result.summa).toBe(2449.7)
  })

  it('rajaa päivämäärällä, päätepäivät mukaan lukien', () => {
    expect(haeTapahtumat(data, { alku: '2026-11-02', loppu: '2026-11-02' }).tapahtumat).toHaveLength(1)
  })

  it('rajaa kategorialla kirjainkoosta välittämättä', () => {
    const result = haeTapahtumat(data, { kategoria: 'ruoka' })
    expect(result.tapahtumat.map((t) => t.saaja)).toEqual(['K-MARKET ESIMERKKI'])
    expect(result.tapahtumat[0].kategoria).toBe('Ruoka')
  })

  it('hakee luokittelemattomat', () => {
    const result = haeTapahtumat(data, { luokittelematon: true })
    expect(result.tapahtumat.map((t) => t.saaja)).toEqual(['PAYPAL *XQ7731'])
  })

  it('näyttää enintään rajan verran, mutta laskee summan kaikista', () => {
    expect(haeTapahtumat(data, { raja: 1 })).toMatchObject({ loytyi: 3, naytetaan: 1, summa: 2449.7 })
  })

  it('ei koskaan palauta viestikenttää', () => {
    expect(JSON.stringify(haeTapahtumat(data, {}))).not.toMatch(/message|viesti|salainen/)
  })

  it('kertoo virheelliset rajaukset', () => {
    expect(() => haeTapahtumat(data, { kategoria: 'Lelut' })).toThrow('Vaihtoehdot: Ruoka, Tulot, Omat siirrot')
    expect(() => haeTapahtumat(data, { alku: '2026-12-01', loppu: '2026-11-01' })).toThrow('alku')
    expect(() => haeTapahtumat(data, { kategoria: 'Ruoka', luokittelematon: true })).toThrow('joko')
  })
})
