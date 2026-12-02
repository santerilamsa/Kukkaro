import { describe, expect, it } from 'vitest'
import { piecesToLines } from './lines'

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
