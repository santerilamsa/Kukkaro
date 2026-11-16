import type { Category, Receipt } from './receipts'

/** Kuukauden tunniste muodossa "2026-11" */
export type MonthKey = string

export const monthKeyOf = (iso: string): MonthKey => iso.slice(0, 7)

export function currentMonthKey(): MonthKey {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Viimeiset n kuukautta, vanhin ensin, päättyen kuukauteen end */
export const lastMonths = (end: MonthKey, n: number): MonthKey[] =>
  Array.from({ length: n }, (_, i) => shiftMonth(end, i - (n - 1)))

const monthNames = [
  'tammikuu', 'helmikuu', 'maaliskuu', 'huhtikuu', 'toukokuu', 'kesäkuu',
  'heinäkuu', 'elokuu', 'syyskuu', 'lokakuu', 'marraskuu', 'joulukuu',
]
const monthShort = ['tam', 'hel', 'maa', 'huh', 'tou', 'kes', 'hei', 'elo', 'syy', 'lok', 'mar', 'jou']

const monthIndex = (key: MonthKey) => Number(key.slice(5, 7)) - 1

/** "marraskuu 2026" */
export const monthLabel = (key: MonthKey) => `${monthNames[monthIndex(key)]} ${key.slice(0, 4)}`
/** "Marraskuu 2026" */
export const monthTitle = (key: MonthKey) => {
  const l = monthLabel(key)
  return l[0].toUpperCase() + l.slice(1)
}
/** "lokakuussa" – vertailutekstejä varten */
export const monthInessive = (key: MonthKey) => `${monthNames[monthIndex(key)]}ssa`
/** "mar" – kaavion akselille */
export const monthShortLabel = (key: MonthKey) => monthShort[monthIndex(key)]

export type Totals = { spent: number; saved: number; count: number }

const round2 = (n: number) => Math.round(n * 100) / 100

export function totalsOf(receipts: Receipt[]): Totals {
  let spent = 0
  let saved = 0
  for (const r of receipts) {
    for (const i of r.receipt_items) {
      spent += Number(i.price)
      saved += Number(i.discount_amount)
    }
  }
  return { spent: round2(spent), saved: round2(saved), count: receipts.length }
}

export const receiptsInMonth = (receipts: Receipt[], key: MonthKey) =>
  receipts.filter((r) => monthKeyOf(r.purchased_on) === key)

export type MonthPoint = Totals & { key: MonthKey }

export function monthSeries(receipts: Receipt[], months: MonthKey[]): MonthPoint[] {
  return months.map((key) => ({ key, ...totalsOf(receiptsInMonth(receipts, key)) }))
}

export type CategoryRow = { id: string | null; name: string; spent: number; saved: number; items: number }

/** Menot ja säästöt tuoteryhmittäin, suurin ensin. Ilman ryhmää → "Ei ryhmää". */
export function categoryBreakdown(receipts: Receipt[], categories: Category[]): CategoryRow[] {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const rows = new Map<string, CategoryRow>()
  for (const r of receipts) {
    for (const i of r.receipt_items) {
      const id = i.category_id && names.has(i.category_id) ? i.category_id : null
      const k = id ?? '—'
      const row = rows.get(k) ?? { id, name: id ? names.get(id)! : 'Ei ryhmää', spent: 0, saved: 0, items: 0 }
      row.spent += Number(i.price)
      row.saved += Number(i.discount_amount)
      row.items += 1
      rows.set(k, row)
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, spent: round2(r.spent), saved: round2(r.saved) }))
    .sort((a, b) => b.spent - a.spent)
}

/**
 * Muutos edelliseen prosentteina. null jos vertailukohtaa ei ole.
 * Esim. 90 vs 100 → -10
 */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null
  return Math.round(((now - before) / before) * 100)
}

/** Säästöprosentti: kuinka paljon alennukset pienensivät alkuperäistä hintaa */
export function savingsRate(t: Totals): number {
  const original = t.spent + t.saved
  return original > 0 ? Math.round((t.saved / original) * 100) : 0
}
