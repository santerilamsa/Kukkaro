import { describe, expect, it } from 'vitest'
import { testData } from '../testData'
import { kuukausiyhteenveto } from './kuukausiyhteenveto'

describe('kuukausiyhteenveto', () => {
  it('laskee marraskuun luvut', () => {
    const result = kuukausiyhteenveto(testData(), { kuukausi: '2026-11' })

    expect(result.menot).toBe(50.3)
    expect(result.tulot).toBe(0)
    expect(result.luokittelemattomia).toBe(1)
    expect(result.kategoriat).toEqual([
      { nimi: 'Ruoka', summa: 30.2, tapahtumia: 1 },
      { nimi: 'Luokittelematta', summa: 20.1, tapahtumia: 1 },
    ])
  })
})