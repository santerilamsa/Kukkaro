import type { SupabaseClient } from '@supabase/supabase-js'
import { check } from '../src/lib/pages'

export type Report = { luotu: string; raportoituAsti: string; uusia: number; teksti: string }

export type NewReport = Omit<Report, 'luotu'>

export type ReportStore = {
  latest(): Promise<Report | null>
  save(report: NewReport): Promise<void>
}

type Row = { created_at: string; covered_until: string; new_count: number; body: string }

export function supabaseReportStore(client: () => Promise<SupabaseClient>): ReportStore {
  return {
    async latest() {
      const supabase = await client()
      const rows = check(
        await supabase
          .from('weekly_reports')
          .select('created_at, covered_until, new_count, body')
          .order('covered_until', { ascending: false })
          .limit(1),
      ) as Row[]
      const row = rows[0]
      return row
        ? { luotu: row.created_at, raportoituAsti: row.covered_until, uusia: row.new_count, teksti: row.body }
        : null
    },

    async save({ raportoituAsti, uusia, teksti }) {
      const supabase = await client()
      check(await supabase.from('weekly_reports').insert({ covered_until: raportoituAsti, new_count: uusia, body: teksti }))
    },
  }
}
