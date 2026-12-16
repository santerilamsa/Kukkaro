import { describe, expect, it } from 'vitest'
import { rajaa } from './limit'

describe('rajaa', () => {
  it('ei muuta rajaan mahtuvaa vastausta', () => {
    const result = { summa: 3, rivit: [1, 2] }
    expect(rajaa(result, 'rivit', 2)).toBe(result)
  })

  it('katkaisee listan, kertoo siitä ja säilyttää muut kentät', () => {
    expect(rajaa({ summa: 6, rivit: [1, 2, 3] }, 'rivit', 2)).toEqual({
      summa: 6,
      rivit: [1, 2],
      katkaistu: { loytyi: 3, naytetaan: 2 },
    })
  })
})
