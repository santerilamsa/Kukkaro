import { createClient } from '@supabase/supabase-js'
import { assertDevTarget } from '../scripts/dev-data/target'
import { supabaseAgentStore, type AgentStore } from './agentStore'
import { fetchBankData, type LoadBankData } from './data'
import { supabaseReportStore, type ReportStore } from './reportStore'

/**
 * Kirjautuu tavallisena käyttäjänä, joten rivitason suojaus rajaa näkyvyyden.
 * Toistaiseksi sallitaan vain kehityskanta.
 */
export function connectBank(env: NodeJS.ProcessEnv): { load: LoadBankData; store: AgentStore; reports: ReportStore } {
  const url = assertDevTarget(env.VITE_SUPABASE_URL)
  const { VITE_SUPABASE_ANON_KEY: key, DEV_EMAIL: email, DEV_PASSWORD: password } = env
  if (!key || !email || !password) {
    throw new Error('Tiedostosta .env.devkanta.local puuttuu avain, DEV_EMAIL tai DEV_PASSWORD.')
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } })

  const client = async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(`Kirjautuminen epäonnistui: ${error.message}`)
    }
    return supabase
  }
  return { load: async () => fetchBankData(await client()), store: supabaseAgentStore(client), reports: supabaseReportStore(client) }
}
