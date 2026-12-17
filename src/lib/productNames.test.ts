import { describe, expect, it } from 'vitest'
import { canonicalNames } from './productNames'

/** Kuinka moneksi tuotteeksi nimet jäävät */
const groups = (names: string[]) => new Set(names.map((n) => canonicalNames(names).get(n))).size

describe('tuotenimien yhdistäminen', () => {
  it('yhdistää tekstintunnistuksen kirjoitusvirheet', () => {
    expect(groups(['PohjolanMeijer rasvaton', 'Pohjolanmeijeri rasvaton'])).toBe(1)
    expect(groups(['Valio profeel protvanukas 180g', 'Valio profeel protvanukas 1809'])).toBe(1)
    expect(groups(['Olvi HS Blue Raspberry 4,5%%', 'Olvi HS Blue Raspberry 4,5%'])).toBe(1)
  })

  it('yhdistää kesken katkenneen nimen täydelliseen', () => {
    expect(groups(['Kartanon Ohuen ohut kalkkunaleike', 'Kartanon Ohuen ohut kalk'])).toBe(1)
  })

  it('ei yhdistä eri tuotteita: kana ja kala, eri koot, eri maut', () => {
    expect(groups(['Pirkka kanafilee 400g', 'Pirkka kalafilee 400g'])).toBe(2)
    expect(groups(['Pirkka maito 1l', 'Pirkka maito 2l'])).toBe(2)
    expect(groups(['Valio profeel protvanukas 180g', 'Valio profeel protvanukas 250g'])).toBe(2)
    expect(groups(['Olvi Hard Seltzer Raspber 4,5%', 'Olvi Hard Seltzer JuicedPe 4,5'])).toBe(2)
  })

  it('ei yhdistä lyhyttä nimeä pidempään, jos se ei katkea kesken sanan', () => {
    expect(groups(['Pirkka maitorahka', 'Pirkka maitorahka 500g'])).toBe(2)
  })

  it('valitsee yleisimmän kirjoitusasun, tasatilanteessa pidemmän', () => {
    const names = ['Pohjolanmeijeri rasvaton', 'PohjolanMeijer rasvaton', 'PohjolanMeijer rasvaton']
    expect(canonicalNames(names).get('Pohjolanmeijeri rasvaton')).toBe('PohjolanMeijer rasvaton')
    const tie = ['Valio profeel protvanukas 1809', 'Valio profeel protvanukas 180g']
    expect(canonicalNames(tie).get('Valio profeel protvanukas 1809')).toBe('Valio profeel protvanukas 180g')
  })

  it('ei ketjuta: nimi liitetään vain ryhmän edustajaan', () => {
    // b liittyy a:han ja c liittyisi b:hen, mutta c eroaa a:sta liikaa
    const names = ['Pirkka jauheli', 'Pirkka jauheli', 'Pirkka jauhelih', 'Pirkka jauhelihaa']
    expect(groups(names)).toBe(2)
  })
})
