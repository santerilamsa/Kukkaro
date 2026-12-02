import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parsedSum, parseReceiptText } from './receiptParser'

const parse = (...lines: string[]) => parseReceiptText(lines.join('\n'))

// Päivämäärän hyväksyttävä vuosiväli riippuu kuluvasta päivästä
beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 1) }))
afterEach(() => vi.useRealTimers())

describe('perustiedot', () => {
  it('poimii kaupan, päivän, tuotteet ja loppusumman', () => {
    const r = parse(
      'K-Market Keskusta',
      '25.10.2026 11.32',
      'MAITO 1L 1,19',
      'RUISLEIPÄ 2,49',
      'YHTEENSÄ 3,68',
      'KORTTIMAKSU 3,68',
    )
    expect(r.store).toBe('K-Market Keskusta')
    expect(r.date).toBe('2026-10-25')
    expect(r.items.map((i) => [i.name, i.lineTotal])).toEqual([
      ['Maito 1l', 1.19],
      ['Ruisleipä', 2.49],
    ])
    expect(r.total).toBe(3.68)
    expect(parsedSum(r)).toBe(3.68)
  })

  it('ei lue maksurivejä tuotteiksi', () => {
    const r = parse('Lidl', 'BANAANI 1,50', 'YHTEENSÄ 1,50', 'KÄTEINEN 5,00', 'VAIHTORAHA 3,50')
    expect(r.items).toHaveLength(1)
  })

  it('hyväksyy päivän ilman pistettä, kun rivillä on kellonaika', () => {
    expect(parse('Prisma', '25.10 26 11:32', 'KAHVI 5,99').date).toBe('2026-10-25')
  })

  it('hylkää liian vanhan päivämäärän', () => {
    expect(parse('Prisma', '25.10.2010', 'KAHVI 5,99').date).toBeNull()
  })

  it('palauttaa tyhjän tuloksen tyhjästä tekstistä', () => {
    expect(parseReceiptText('')).toEqual({ store: null, date: null, items: [], total: null })
  })
})

describe('määrät', () => {
  it('liittää määrärivin edelliseen tuotteeseen', () => {
    const r = parse('S-market', 'JOGURTTI 2,38', '2 KPL 1,19 €/KPL')
    expect(r.items).toHaveLength(1)
    expect(r.items[0]).toMatchObject({ quantity: 2, lineTotal: 2.38 })
  })

  it('käyttää määrärivin summaa hinnattomalle tuotteelle', () => {
    const r = parse('K-Market', 'KAURAMAITO', '2 KPL 1,50 €/KPL 3,00')
    expect(r.items[0]).toMatchObject({ name: 'Kauramaito', quantity: 2, lineTotal: 3 })
  })

  it('lukee kilohinnan', () => {
    const r = parse('K-Market', 'TOMAATTI', '0,856 KG 2,10 €/KG 1,80')
    expect(r.items[0]).toMatchObject({ quantity: 0.856, lineTotal: 1.8 })
  })

  it('ohittaa viivakoodin määrärivin edessä', () => {
    const r = parse('Kärkkäinen', 'HAMMASHARJA', '6438014404103 2,000 x 7,50 15,00')
    expect(r.items[0]).toMatchObject({ quantity: 2, lineTotal: 15 })
  })
})

describe('alennukset', () => {
  it('kohdistaa alennusrivin edelliseen tuotteeseen', () => {
    const r = parse('Prisma', 'JAUHELIHA 5,00', 'ALENNUS 30% -1,50', 'YHTEENSÄ 3,50')
    expect(r.items[0]).toMatchObject({ lineTotal: 5, discount: 1.5, discountPercent: 30 })
    expect(parsedSum(r)).toBe(3.5)
  })

  it('ymmärtää miinusmerkin summan perässä', () => {
    const r = parse('Prisma', 'KAHVI 6,00', 'ETU 1,00-')
    expect(r.items[0].discount).toBe(1)
  })

  it('tulkitsee Kärkkäisen nettohinnan niin, että summa täsmää', () => {
    // Rivin hinta on jo alennettu ja alennusrivi kertoo vain säästön
    const r = parse('Kärkkäinen', 'LE-ON ULTRASOFT 9,00', '3,00* LE-ON ULTRASOFT -10,97', 'YHTEENSÄ 9,00')
    expect(r.items).toHaveLength(1)
    expect(r.items[0]).toMatchObject({ lineTotal: 19.97, discount: 10.97 })
    expect(parsedSum(r)).toBe(9)
  })
})

describe('OCR-virheet', () => {
  it('korjaa O-kirjaimen nollaksi hinnassa', () => {
    expect(parse('Lidl', 'OMENA 3,0O').items[0].lineTotal).toBe(3)
  })

  it('valitsee loppusummaan täsmäävän vaihtoehtoisen lukeman', () => {
    const r = parse('Lidl', 'JUUSTO 2,29 2,28', 'YHTEENSÄ 2,29')
    expect(r.items[0].lineTotal).toBe(2.29)
    expect(parsedSum(r)).toBe(2.29)
  })
})

describe('ohitettavat sanat', () => {
  const read = (line: string) =>
    parseReceiptText(['K-MARKET ESIMERKKI', 'MAITO 1L 1,19', line, 'LEIPA 2,50', 'YHTEENSA 5,69'].join('\n'))

  it.each([
    'MUOVIKASSA', 'PUHDISTUSAINE', 'PUHELINKOTELO', 'KUITTIRULLA', 'PALAUTUSJUOMA', 'ARKISTOKANSIO',
    'KORTTIPELI', 'VISAKOIVU LAUTA', 'MAKSALAATIKKO', 'SUMMAMUTIKKA', 'ALVAR AALTO MALJA',
  ])('pitää tuotteen %s', (product) => {
    expect(read(`${product} 2,00`).items).toHaveLength(3)
  })

  it.each([
    'KASSA 3 2,00', 'PUH. 010 123 4,56', 'PUHELIN: 09 123 4,56', 'KUITTI 1234 2,00', 'MAKSUN TAPAHTUMANRO 2,00',
    'PULLONPALAUTUS 2,00', 'VIITENUMERO 12 3,45', 'S-BONUS 2,00',
  ])('ei tee tuotetta rivistä %s', (line) => {
    expect(read(line).items.map((i) => i.name)).toEqual(['Maito 1l', 'Leipa'])
  })

  it.each(['YHTEENSÄ 1,19', 'KORTTI 1,19', 'KORTTIMAKSU 1,19', 'VISA 1,19', 'KORTTITAPAHTUMA 1,19', 'ALV 14 % 1,19', 'MAKSUTAPA 1,19'])(
    'lopettaa luvun riviin %s',
    (line) => {
      const r = parseReceiptText(['MAITO 1L 1,19', line, 'MAKSUN JALKEEN 9,99'].join('\n'))
      expect(r.items.map((i) => i.name)).toEqual(['Maito 1l'])
    },
  )
})
