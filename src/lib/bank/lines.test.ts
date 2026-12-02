import { describe, expect, it } from 'vitest'
import { joinPages, PAGE_BREAK, piecesToLines } from './lines'

describe('piecesToLines', () => {
  it('kokoaa saman korkeuden palat riviksi oikeaan järjestykseen', () => {
    const lines = piecesToLines([
      { text: '0111 KORTTIOSTO', x: 100, y: 680 },
      { text: '4,18-', x: 500, y: 700.5 },
      { text: '261102390000000002', x: 20, y: 700 },
      { text: ' ', x: 60, y: 690 },
      { text: 'KAUPPA', x: 150, y: 699.2 },
    ])
    expect(lines).toEqual(['261102390000000002 KAUPPA 4,18-', '0111 KORTTIOSTO'])
  })
})

describe('joinPages', () => {
  it('poistaa sivuilla toistuvan alatunnisteen ja merkitsee sivunvaihdon', () => {
    const pages = [
      ['261102390000000001 0211 A 1 1,00-', 'viesti', 'PANKKI OY', 'Sivu 1 / 2'],
      ['261103390000000002 0311 B 2 2,00-', '0311 TILISIIRTO', 'PANKKI OY', 'Sivu 2 / 2'],
    ]
    expect(joinPages(pages)).toEqual([pages[0][0], 'viesti', PAGE_BREAK, pages[1][0], '0311 TILISIIRTO'])
  })

  it('ei poista tapahtumarivejä, vaikka sivut päättyisivät samanlaisiin', () => {
    const pages = [['0211 TILISIIRTO'], ['0311 TILISIIRTO']]
    expect(joinPages(pages)).toEqual(['0211 TILISIIRTO', PAGE_BREAK, '0311 TILISIIRTO'])
  })

  it('jättää yksisivuisen otteen ennalleen', () => {
    expect(joinPages([['a', 'b']])).toEqual(['a', 'b'])
  })
})
