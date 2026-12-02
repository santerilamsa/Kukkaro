import { createClient } from '@supabase/supabase-js'
import { assertDevTarget } from '../scripts/dev-data/target'
import { fetchBankData, type LoadBankData } from './data'

/**
 * Kirjautuu tavallisena käyttäjänä, joten rivitason suojaus rajaa näkyvyyden.
 * Toistaiseksi sallitaan vain kehityskanta.
 */
export function bankDataLoader(env: NodeJS.ProcessEnv): LoadBankData {
  const url = assertDevTarget(env.VITE_SUPABASE_URL)
  const { VITE_SUPABASE_ANON_KEY: key, DEV_EMAIL: email, DEV_PASSWORD: password } = env
  if (!key || !email || !password) {
    throw new Error('Tiedostosta .env.devkanta.local puuttuu avain, DEV_EMAIL tai DEV_PASSWORD.')
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } })

  return async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(`Kirjautuminen epäonnistui: ${error.message}`)
    }
    return fetchBankData(supabase)
  }
}
