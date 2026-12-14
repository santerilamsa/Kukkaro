import { assertDevTarget, PRODUCTION_REF } from '../scripts/dev-data/target'

export type Env = Record<string, string | undefined>

export type Settings = {
  target: 'devkanta' | 'tuotanto'
  url: string
  key: string
  email: string
  password: string
  /** Kirjoittavat työkalut ovat käytössä vain nimenomaisella luvalla */
  write: boolean
  /** true = sähköposti on lukijatili, jolla tietokanta sallii vain lukemisen */
  reader: boolean
}

/** service_role- ja secret-avaimet ohittaisivat rivitason suojauksen */
function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const payload = key.split('.')[1]
  if (!payload) return false
  try {
    return (JSON.parse(Buffer.from(payload, 'base64url').toString()) as { role?: string }).role === 'service_role'
  } catch {
    return false
  }
}

function read(env: Env, file: string, prefix: 'DEV' | 'TUOTANTO'): Omit<Settings, 'target' | 'url'> {
  // Lupa luetaan käytössä olevan kannan tiedostosta, joten kehityskannan lupa ei koske tuotantoa
  const key = env.VITE_SUPABASE_ANON_KEY
  const write = env.MCP_KIRJOITUS === 'kylla'
  // Lukutilassa käytetään lukijatiliä, jos se on annettu. Puolikas asetus on virhe, ei paluu omalle tilille.
  const reader = !write && Boolean(env.LUKIJA_EMAIL || env.LUKIJA_PASSWORD)
  const account = reader ? 'LUKIJA' : prefix
  const email = env[`${account}_EMAIL`]
  const password = env[`${account}_PASSWORD`]
  if (!key || key === 'xxxx' || !email || !password) {
    throw new Error(`Tiedostosta ${file} puuttuu avain, ${account}_EMAIL tai ${account}_PASSWORD.`)
  }
  if (isSecretKey(key)) throw new Error(`Tiedostossa ${file} on salainen avain. Käytä julkista anon-avainta.`)
  return { key, email, password, write, reader }
}

/**
 * Valitsee kannan. Tuotanto otetaan käyttöön vain, kun .env.tuotanto.local sisältää rivin
 * SALLI_TUOTANTO=kylla. Virheelliset tuotantoasetukset eivät vaihda hiljaa kehityskantaan.
 */
export function chooseSettings(production: Env | null, dev: Env | null): Settings {
  if (production?.SALLI_TUOTANTO === 'kylla') {
    const url = production.VITE_SUPABASE_URL
    if (!url?.toLowerCase().includes(PRODUCTION_REF)) {
      throw new Error('Tiedoston .env.tuotanto.local osoite ei ole tuotantokanta.')
    }
    return { target: 'tuotanto', url, ...read(production, '.env.tuotanto.local', 'TUOTANTO') }
  }
  if (!dev) throw new Error('Tiedosto .env.devkanta.local puuttuu.')
  const url = assertDevTarget(dev.VITE_SUPABASE_URL)
  return { target: 'devkanta', url, ...read(dev, '.env.devkanta.local', 'DEV') }
}
