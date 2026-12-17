import { createClient } from '@supabase/supabase-js'
import { supabaseAgentStore, type AgentStore } from './agentStore'
import { fetchBankData, type LoadBankData } from './data'
import { ToolError } from './errors'
import { supabaseReportStore, type ReportStore } from './reportStore'
import { supabaseMealPlanStore, type MealPlanStore } from './mealPlanStore'
import { fetchShoppingData, type LoadShoppingData } from './shoppingData'
import type { Settings } from './settings'

/**
 * Kirjautuu tavallisena käyttäjänä, joten rivitason suojaus rajaa näkyvyyden.
 * Kannan valinta ja sen tarkistukset: settings.ts.
 */
export function connectBank({ url, key, email, password }: Pick<Settings, 'url' | 'key' | 'email' | 'password'>): { load: LoadBankData; loadShopping: LoadShoppingData; plans: MealPlanStore; store: AgentStore; reports: ReportStore } {
  const supabase = createClient(url, key, { auth: { persistSession: false } })

  const client = async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new ToolError('kirjautuminen', 'Kirjautuminen epäonnistui.', { cause: error })
    }
    return supabase
  }
  return { load: async () => fetchBankData(await client()), loadShopping: async () => fetchShoppingData(await client()), plans: supabaseMealPlanStore(client), store: supabaseAgentStore(client), reports: supabaseReportStore(client) }
}
