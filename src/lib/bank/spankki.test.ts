import { describe, expect, it } from 'vitest'
import { PAGE_BREAK } from './lines'
import { looksLikeSPankki, parseSPankki, reconciles } from './spankki'

// Kaikki nimet, summat ja tunnukset ovat keksittyjä; vain rivien rakenne vastaa tiliotetta.
const sample = `
ARKISTOINTITUNNUS MÄÄRÄ
SAAJAN TILINUMERO
TILIÖINTITAP.
NRO
KIRJAUSPÄIVÄ 02.11.26 SALDO 30.10.26 100,00+
261102390000000001 0211 ESIMERKKI OY 1 500,00+
0211 PALKKA
MARRASKUU
MAKSAJAN VIITE
AB12 20261102X00000000001
ARKISTOINTITUNNUS
202610300000ABC00001
261102390000000002 A 3110 K-MARKET ESIMERKKI 2 4,18-
0111 KORTTIOSTO
123456******7890 261031000001
K-MARKET ESIMERKKI OULU
261102390000000003 A 0211 Sähköyhtiö Esimerkki 3 153,96-
0211 TILISIIRTO
00000000000000000000
MAKSAJAN VIITE
00000000-aaaa-bbbb-cccc-000000000000
IBAN
FI0000000000000000
BIC
ESIMFIHH
Välittäjä Oyj
KIRJAUSPÄIVÄ 03.11.26
261103390000000004 A 0211 S MARKET ESIMERKKI 4 10,00-
0311 KORTTIOSTO
123456******7890 261102000002
S MARKET ESIMERKKI Oulu
`.split('\n')

describe('parseSPankki', () => {
  const { transactions, opening } = parseSPankki(sample)

  it('lukee kaikki tapahtumat ja alkusaldon', () => {
    expect(transactions.map((t) => t.amount)).toEqual([500, -4.18, -153.96, -10])
    expect(opening).toEqual({ date: '2026-10-30', amount: 100 })
  })

  it('lukee korttioston kentät ilman kortin numeroa', () => {
    expect(transactions[1]).toEqual({
      bookedOn: '2026-11-02',
      paidOn: '2026-10-31',
      amount: -4.18,
      counterparty: 'K-MARKET ESIMERKKI',
      message: null,
      type: 'KORTTIOSTO',
      archiveId: '261102390000000002',
      bank: 'spankki',
    })
  })

  it('pitää viestin mutta jättää pois viitteet ja tilinumerot', () => {
    expect(transactions[0].message).toBe('MARRASKUU')
    expect(transactions[2].message).toBe('Välittäjä Oyj')
  })

  it('vaihtaa kirjauspäivän väliotsikosta', () => {
    expect(transactions[3].bookedOn).toBe('2026-11-03')
  })

  it.each(['1.527,38', '1 527,38', '1527,38'])('lukee tuhannet muodossa %s', (written) => {
    const result = parseSPankki(['KIRJAUSPÄIVÄ 02.11.26', `261102390000000001 0211 ESIMERKKI OY 1 ${written}+`])
    expect(result.transactions[0]).toMatchObject({ counterparty: 'ESIMERKKI OY', amount: 1527.38 })
  })

  it('lukee tuhannet, vaikka järjestysnumero ei ala ykkösestä', () => {
    const result = parseSPankki(['KIRJAUSPÄIVÄ 02.11.26', '261102390000000001 A 0211 KAUPPA 57 1 234,56-'])
    expect(result.transactions[0]).toMatchObject({ counterparty: 'KAUPPA', amount: -1234.56 })
  })

  it('lukee tuhannet myös saldosta', () => {
    const result = parseSPankki(['KIRJAUSPÄIVÄ 02.11.26 SALDO 30.10.26 12 345,67+'])
    expect(result.opening?.amount).toBe(12345.67)
  })

  it('ei sekoita nimen lopussa olevaa numeroa järjestysnumeroon', () => {
    const result = parseSPankki(['KIRJAUSPÄIVÄ 02.11.26', '261102390000000001 A 0211 KIOSKI 24 1 3,50-'])
    expect(result.transactions[0]).toMatchObject({ counterparty: 'KIOSKI 24', amount: -3.5 })
  })

  it('päättelee edellisen vuoden vuodenvaihteessa', () => {
    const result = parseSPankki(['KIRJAUSPÄIVÄ 02.01.27', '270102390000000001 A 3112 KAUPPA 1 3,50-'])
    expect(result.transactions[0].paidOn).toBe('2026-12-31')
  })
})

describe('reconciles', () => {
  it('vertaa tapahtumia loppusaldoon', () => {
    expect(reconciles(parseSPankki([...sample, 'SALDO 30.11.26 431,86+']))).toBe(true)
    expect(reconciles(parseSPankki([...sample, 'SALDO 30.11.26 400,00+']))).toBe(false)
  })

  it('palauttaa null, jos loppusaldoa ei ole', () => {
    expect(reconciles(parseSPankki(sample))).toBeNull()
  })
})

describe('looksLikeSPankki', () => {
  it('tunnistaa tiliotteen rakenteen', () => {
    expect(looksLikeSPankki(sample)).toBe(true)
    expect(looksLikeSPankki(['Kuitti', 'Maito 1,09'])).toBe(false)
  })
})

describe('sivunvaihto ja tilinumerot', () => {
  const first = ['KIRJAUSPÄIVÄ 02.11.26', '261102390000000001 0211 ESIMERKKI OY 1 10,00-', '0211 TILISIIRTO', 'Lasku 12']

  it('ei lisää seuraavan sivun otsakkeita viestiin', () => {
    const { transactions } = parseSPankki([
      ...first, PAGE_BREAK, 'ESIMERKKIPANKKI', 'TILIOTE 11', 'ARKISTOINTITUNNUS', 'SAAJAN TILINUMERO',
      'KIRJAUSPÄIVÄ 03.11.26', '261103390000000002 0311 TOINEN 2 5,00-',
    ])
    expect(transactions.map((t) => t.message)).toEqual(['Lasku 12', null])
  })

  it('lukee tapahtumalajin, vaikka se siirtyi seuraavalle sivulle', () => {
    const { transactions } = parseSPankki([...first.slice(0, 2), PAGE_BREAK, 'OTSAKE', '0211 PALKKA'])
    expect(transactions[0]).toMatchObject({ type: 'PALKKA', message: null })
  })

  it('poistaa tilinumeron viestistä', () => {
    const { transactions } = parseSPankki([...first, 'TILI FI00 0000 0000 0000 00', 'FI0000000000000000'])
    expect(transactions[0].message).toBe('Lasku 12 TILI')
  })
})
