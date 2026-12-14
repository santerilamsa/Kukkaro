/*
 * Mallille näytetään vain ToolError-virheiden viesti. Muut virheet (esim. Supabasen) voivat
 * sisältää kannan rakennetta tai dataa, joten ne kirjataan lokiin ja mallille annetaan yleisviesti.
 */

export type ErrorKind = 'syote' | 'kirjautuminen' | 'asetukset' | 'tietokanta'

const OHJEET: Record<ErrorKind, string> = {
  syote: 'Korjaa parametrit ja yritä uudelleen.',
  kirjautuminen: 'Älä yritä uudelleen. Pyydä käyttäjää tarkistamaan sähköposti, salasana ja verkkoyhteys.',
  asetukset: 'Älä yritä uudelleen. Pyydä käyttäjää korjaamaan asetustiedosto ja käynnistämään Claude Code uudelleen.',
  tietokanta: 'Yritä kerran uudelleen. Jos virhe toistuu, kerro käyttäjälle; tarkempi syy on palvelimen lokissa.',
}

export class ToolError extends Error {
  readonly kind: ErrorKind

  constructor(kind: ErrorKind, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ToolError'
    this.kind = kind
  }
}

/** Kutsussa oli vikaa: viestin pitää kertoa mallille, mitä korjata */
export const inputError = (message: string) => new ToolError('syote', message)

export function describeError(error: unknown) {
  const known = error instanceof ToolError
  // stdout on varattu protokollalle, joten loki menee stderriin
  if (!known || error.cause) console.error(error)
  const kind = known ? error.kind : 'tietokanta'
  return { virhe: kind, viesti: known ? error.message : 'Tietokantahaku epäonnistui.', ohje: OHJEET[kind] }
}
