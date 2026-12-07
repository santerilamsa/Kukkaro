import { check, db } from './db'

/** MCP-agenttien tallentama viikkoraportti (taulu weekly_reports) */
export type WeeklyReport = { id: string; createdAt: string; newCount: number; body: string }

type Row = { id: string; created_at: string; new_count: number; body: string }

/** Näytettävien raporttien enimmäismäärä: noin vuosi viikkoraportteja */
const LIMIT = 52

/** Raportit uusin ensin */
export async function fetchReports(): Promise<WeeklyReport[]> {
  const rows = check(
    await db()
      .from('weekly_reports')
      .select('id, created_at, new_count, body')
      .order('covered_until', { ascending: false })
      .limit(LIMIT),
  ) as Row[]
  return rows.map((r) => ({ id: r.id, createdAt: r.created_at, newCount: r.new_count, body: r.body }))
}
