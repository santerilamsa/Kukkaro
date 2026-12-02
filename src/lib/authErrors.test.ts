import { describe, expect, it } from 'vitest'
import { translateAuthError } from './authErrors'

describe('translateAuthError', () => {
  it('kääntää väärät tunnukset', () => {
    expect(translateAuthError('Invalid login credentials')).toBe('Väärä sähköposti tai salasana.')
  })

  it.each(['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.'])(
    'kääntää verkkovirheen: %s',
    (message) => {
      expect(translateAuthError(message)).toMatch(/^Yhteys palvelimeen epäonnistui/)
    },
  )

  it('ei näytä tuntematonta englanninkielistä virhettä', () => {
    expect(translateAuthError('Database error saving new user')).toBe(
      'Jokin meni vikaan. Yritä hetken kuluttua uudelleen.',
    )
  })
})
