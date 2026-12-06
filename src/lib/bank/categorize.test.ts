import { describe, expect, it } from 'vitest'
import { categorize, DEFAULT_CATEGORIES } from './categorize'
import type { BankTransaction } from './types'

// Kaikki tapahtumat ovat keksittyjä
const tx = (counterparty: string, patch: Partial<BankTransaction> = {}): BankTransaction => ({
  bookedOn: '2026-11-02',
  paidOn: '2026-11-01',
  amount: -10,
  counterparty,
  message: null,
  type: 'KORTTIOSTO',
  archiveId: '261102390000000001',
  bank: 'spankki',
  ...patch,
})

describe('valmiit säännöt', () => {
  it.each([
    ['K-MARKET ESIMERKKI', 'Ruoka'],
    ['S MARKET ESIMERKKI', 'Ruoka'],
    ['Lidl Oulu', 'Ruoka'],
    ["McDonald's Esimerkki", 'Ruoka'],
    ['RAVINTOLA ESIMERKKI', 'Ruoka'],
    ['ABC ESIMERKKI', 'Liikenne'],
    ['VR-Yhtymä Oyj', 'Liikenne'],
    ['NETFLIX.COM', 'Tilaukset'],
    ['FINNKINO OY', 'Viihde'],
    ['Keskusapteekki', 'Terveys'],
    ['H&M ESIMERKKI', 'Ostokset'],
    ['Esimerkin Energia Oy', 'Asuminen'],
    ['Sähköyhtiö Esimerkki', 'Asuminen'],
  ])('%s → %s', (name, category) => {
    expect(categorize(tx(name))).toEqual({ category, source: 'builtin' })
  })

  it('tunnistaa Salen vain saajan alusta', () => {
    expect(categorize(tx('SALE KEMPELE')).category).toBe('Ruoka')
    expect(categorize(tx('Sale-kauppa Oulu')).category).toBe('Ruoka')
  })

  it.each(['VRK ESIMERKKI', 'ABCD OY', 'SALESIANO', 'TUNTEMATON OY', 'HOTEL SALE', 'SUMMER SALE OY'])('ei arvaa: %s', (name) => {
    expect(categorize(tx(name))).toEqual({ category: null, source: null })
  })

  it('löytää vuokran viestistä, mutta ei lue kauppoja viestistä', () => {
    expect(categorize(tx('Matti Esimerkki', { message: 'Marraskuun vuokra', type: 'TILISIIRTO' })).category).toBe('Asuminen')
    expect(categorize(tx('Matti Esimerkki', { message: 'Lidl-ostokset', type: 'TILISIIRTO' })).category).toBeNull()
  })

  it('pitää palkan ja muun saapuvan rahan tulona', () => {
    expect(categorize(tx('PRISMA ESIMERKKI', { amount: 1500, type: 'PALKKA' })).category).toBe('Tulot')
    expect(categorize(tx('Matti Esimerkki', { amount: 20, type: 'TILISIIRTO' })).category).toBe('Tulot')
  })

  it('kohdistaa kaupan hyvityksen kaupan kategoriaan', () => {
    expect(categorize(tx('TOKMANNI ESIMERKKI', { amount: 12 })).category).toBe('Ostokset')
  })

  it('käyttää vain oletuskategorioiden nimiä', () => {
    const names = DEFAULT_CATEGORIES.map((c) => c.name)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('omat säännöt', () => {
  it('ohittavat valmiit säännöt kirjainkoosta riippumatta', () => {
    expect(categorize(tx('ABC ESIMERKKI'), [{ keyword: 'abc esimerkki', category: 'Ruoka' }])).toEqual({
      category: 'Ruoka',
      source: 'own',
    })
  })

  it('hakee myös viestistä', () => {
    const rules = [{ keyword: 'säästöön', category: 'Omat siirrot' }]
    expect(categorize(tx('Matti Esimerkki', { message: 'Säästöön' }), rules).category).toBe('Omat siirrot')
  })

  it('valitsee pisimmän osuvan hakusanan', () => {
    const rules = [
      { keyword: 'esimerkki', category: 'Muut menot' },
      { keyword: 'kioski esimerkki', category: 'Viihde' },
    ]
    expect(categorize(tx('KIOSKI ESIMERKKI'), rules).category).toBe('Viihde')
  })

  it('osuu vain kokonaisiin sanoihin', () => {
    const rules = [{ keyword: 'abc', category: 'Liikenne' }]
    expect(categorize(tx('ABC KEMPELE'), rules).source).toBe('own')
    expect(categorize(tx('ABCDE OY'), rules).category).toBeNull()
  })

  it('ei yhdistä saajaa ja viestiä yhdeksi tekstiksi', () => {
    const rules = [{ keyword: 'kioski pohjoinen', category: 'Viihde' }]
    expect(categorize(tx('KIOSKI', { message: 'POHJOINEN' }), rules).category).toBeNull()
    expect(categorize(tx('KIOSKI POHJOINEN', { message: 'POHJOINEN' }), rules).category).toBe('Viihde')
  })

  it('ohittaa tyhjän hakusanan', () => {
    expect(categorize(tx('TUNTEMATON OY'), [{ keyword: ' - ', category: 'Ruoka' }]).category).toBeNull()
  })
})
