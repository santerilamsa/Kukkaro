/** Tuotantoprojektin tunniste (näkyy myös julkaistun sovelluksen verkkopyynnöissä) */
export const PRODUCTION_REF = 'tudmbfgwzaljjmyzzvff'

/** Pysäyttää, jos osoite puuttuu tai osoittaa tuotantoon */
export function assertDevTarget(url: string | undefined): string {
  if (!url || url.includes('xxxx')) {
    throw new Error('Kehityskannan osoite puuttuu. Täytä tiedosto .env.devkanta.local.')
  }
  if (url.toLowerCase().includes(PRODUCTION_REF)) {
    throw new Error('Osoite on tuotantokanta. Keksittyä dataa ei kirjoiteta tuotantoon.')
  }
  return url
}
