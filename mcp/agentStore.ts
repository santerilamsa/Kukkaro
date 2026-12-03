/*
 * Ainoat kirjoitukset kantaan. Ehdot ovat samassa lauseessa kuin muutos, joten välissä
 * käsin tehtyä korjausta ei voi ylikirjoittaa.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { check, fetchPages } from '../src/lib/pages'

export type AgentRun = { ajo_id: string; muutoksia: number; viimeisin: string }

export type AgentStore = {
  /** Asettaa kategorian vain luokittelemattomalle. false = tapahtumaa ei muutettu. */
  categorize(transactionId: string, categoryId: string, runId: string): Promise<boolean>
  /** Palauttaa ajon luokittelut tyhjiksi; myöhemmin käsin tai säännöllä muutettuihin ei kosketa. */
  revert(runId: string): Promise<number>
  /** Ajot, joissa on vielä voimassa olevia agentin luokitteluja, uusin ensin */
  runs(): Promise<AgentRun[]>
}

export function groupRuns(rows: { agent_run_id: string; agent_changed_at: string }[]): AgentRun[] {
  const runs = new Map<string, AgentRun>()
  for (const r of rows) {
    const run = runs.get(r.agent_run_id) ?? { ajo_id: r.agent_run_id, muutoksia: 0, viimeisin: r.agent_changed_at }
    run.muutoksia++
    if (r.agent_changed_at > run.viimeisin) run.viimeisin = r.agent_changed_at
    runs.set(r.agent_run_id, run)
  }
  return [...runs.values()].sort((a, b) => b.viimeisin.localeCompare(a.viimeisin))
}

export function supabaseAgentStore(client: () => Promise<SupabaseClient>): AgentStore {
  return {
    async categorize(transactionId, categoryId, runId) {
      const supabase = await client()
      const rows = check(
        await supabase
          .from('bank_transactions')
          .update({
            category_id: categoryId,
            category_source: 'agent',
            agent_run_id: runId,
            agent_changed_at: new Date().toISOString(),
          })
          .eq('id', transactionId)
          .is('category_id', null)
          .select('id'),
      ) as unknown[]
      return rows.length === 1
    },

    async revert(runId) {
      const supabase = await client()
      const rows = check(
        await supabase
          .from('bank_transactions')
          .update({ category_id: null, category_source: null, agent_run_id: null, agent_changed_at: null })
          .eq('agent_run_id', runId)
          .eq('category_source', 'agent')
          .select('id'),
      ) as unknown[]
      return rows.length
    },

    async runs() {
      const supabase = await client()
      return groupRuns(
        await fetchPages<{ agent_run_id: string; agent_changed_at: string }>((from, to) =>
          supabase
            .from('bank_transactions')
            .select('agent_run_id, agent_changed_at', { count: 'exact' })
            .eq('category_source', 'agent')
            .order('id')
            .range(from, to),
        ),
      )
    },
  }
}
