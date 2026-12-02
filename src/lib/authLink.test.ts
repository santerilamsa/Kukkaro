import { describe, expect, it } from 'vitest'
import { authLinkError, isRecoveryLink } from './authLink'

describe('sähköpostilinkit', () => {
  it('tunnistaa vain palautuslinkin', () => {
    expect(isRecoveryLink('#access_token=abc&refresh_token=def&type=recovery')).toBe(true)
    expect(isRecoveryLink('#access_token=abc&type=signup')).toBe(false)
    expect(isRecoveryLink('#/kuitit')).toBe(false)
    expect(isRecoveryLink('')).toBe(false)
  })

  it('kertoo vanhentuneesta linkistä suomeksi', () => {
    expect(authLinkError('#error=access_denied&error_code=otp_expired&error_description=x')).toMatch(/vanhentunut/)
    expect(authLinkError('#error=server_error&error_description=x')).toMatch(/ei toiminut/)
    expect(authLinkError('#/kuitit')).toBeNull()
  })
})
