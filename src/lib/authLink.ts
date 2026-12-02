// Sähköpostilinkeistä palattaessa Supabase lisää tiedot osoitteen #-osaan

/** Onko tultu salasanan palautuslinkistä */
export const isRecoveryLink = (hash: string) => new URLSearchParams(hash.slice(1)).get('type') === 'recovery'

/** Virheteksti, jos linkki ei kelvannut, muuten null */
export function authLinkError(hash: string): string | null {
  const params = new URLSearchParams(hash.slice(1))
  if (!params.get('error_code') && !params.get('error_description')) return null
  return params.get('error_code') === 'otp_expired'
    ? 'Linkki on vanhentunut tai jo käytetty. Tilaa uusi linkki.'
    : 'Linkki ei toiminut. Tilaa uusi linkki.'
}
