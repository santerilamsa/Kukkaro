import type { Category, Receipt } from './receipts'

/** Kuukauden tunniste muodossa "2026-11" */
export type MonthKey = string

export const monthKeyOf = (iso: string): MonthKey => iso.slice(0, 7)

export const isMonthKey = (v: string | null): v is MonthKey => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)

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

/* ---------- Aikavälit ---------- */

export type Period = 'month' | 'year' | 'all'

export const periods: { id: Period; label: string }[] = [
  { id: 'month', label: 'Tämä kuu' },
  { id: 'year', label: 'Tämä vuosi' },
  { id: 'all', label: 'Kaikki' },
]

export const isPeriod = (v: string | null): v is Period => v === 'month' || v === 'year' || v === 'all'

/** Ostokset valitulta aikaväliltä; "tämä kuu/vuosi" lasketaan kuukaudesta now */
export function receiptsInPeriod(receipts: Receipt[], period: Period, now: MonthKey): Receipt[] {
  if (period === 'all') return receipts
  if (period === 'month') return receiptsInMonth(receipts, now)
  const year = now.slice(0, 4)
  return receipts.filter((r) => r.purchased_on.startsWith(year))
}

/** "marraskuussa 2026" / "vuonna 2026" / "yhteensä" */
export function periodPhrase(period: Period, now: MonthKey): string {
  if (period === 'month') return `${monthInessive(now)} ${now.slice(0, 4)}`
  if (period === 'year') return `vuonna ${now.slice(0, 4)}`
  return 'yhteensä'
}

/* ---------- Tuoterivit ---------- */

export type ItemWithReceipt = {
  receiptId: string
  name: string
  store: string | null
  date: string
  categoryId: string | null
  quantity: number
  /** Rivin maksettu summa */
  price: number
  discount: number
  percent: number | null
}

export function flattenItems(receipts: Receipt[]): ItemWithReceipt[] {
  return receipts.flatMap((r) =>
    r.receipt_items.map((i) => ({
      receiptId: r.id,
      name: i.name,
      store: r.store,
      date: r.purchased_on,
      categoryId: i.category_id,
      quantity: Number(i.quantity) > 0 ? Number(i.quantity) : 1,
      price: Number(i.price),
      discount: Number(i.discount_amount),
      percent: i.discount_percent == null ? null : Number(i.discount_percent),
    })),
  )
}

/** Tuotteen kaikkien rivien tunnisteet: nimen vaihto kohdistuu näihin. Rivit ilman tunnistetta ohitetaan. */
export const itemIdsOfProduct = (receipts: Receipt[], key: string): string[] =>
  receipts.flatMap((r) => r.receipt_items.filter((i) => i.id && nameKey(i.name) === key).map((i) => i.id!))

/** Suurimmat yksittäiset alennukset euroina */
export const topDiscounts = (receipts: Receipt[], n: number) =>
  flattenItems(receipts)
    .filter((i) => i.discount > 0)
    .sort((a, b) => b.discount - a.discount)
    .slice(0, n)

/** Montako tuotetta oli alennuksessa */
export const discountedCount = (receipts: Receipt[]) =>
  flattenItems(receipts).filter((i) => i.discount > 0).length

/* ---------- Kaupat ---------- */

/** Kaupan / tuotteen nimen vertailuavain: pienet kirjaimet, ylimääräiset välit pois */
export const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fi')

/** Yleisin kirjoitusasu samalle avaimelle (esim. "K-Market" vs "k-market") */
function mostCommon(names: string[]): string {
  const counts = new Map<string, number>()
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
}

export type StoreSummary = Totals & {
  key: string
  name: string
  lastVisit: string
  receipts: Receipt[]
}

/** Kaupat, joissa on käyty: eniten rahaa ensin. Ilman kauppaa olevat jätetään pois. */
export function storeSummaries(receipts: Receipt[]): StoreSummary[] {
  const groups = new Map<string, Receipt[]>()
  for (const r of receipts) {
    if (!r.store?.trim()) continue
    const k = nameKey(r.store)
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  return [...groups.entries()]
    .map(([key, list]) => ({
      key,
      name: mostCommon(list.map((r) => r.store!.trim())),
      lastVisit: list.reduce((max, r) => (r.purchased_on > max ? r.purchased_on : max), ''),
      receipts: [...list].sort((a, b) => b.purchased_on.localeCompare(a.purchased_on)),
      ...totalsOf(list),
    }))
    .sort((a, b) => b.spent - a.spent)
}

/* ---------- Hintaseuranta ---------- */

export type PricePoint = {
  receiptId: string
  date: string
  store: string | null
  /** Maksettu kappale-/kilohinta */
  price: number
  /** Kappalehinta ilman alennusta */
  normal: number
  /** Alennus kappaletta kohden */
  discount: number
  percent: number | null
  /** Montako ostettiin kerralla */
  quantity: number
}

export type ProductHistory = {
  key: string
  name: string
  /** Vanhin ensin */
  points: PricePoint[]
  min: number
  max: number
  avg: number
  last: PricePoint
}

export function productHistories(receipts: Receipt[]): ProductHistory[] {
  const groups = new Map<string, ItemWithReceipt[]>()
  for (const i of flattenItems(receipts)) {
    if (!i.name.trim()) continue
    const k = nameKey(i.name)
    groups.set(k, [...(groups.get(k) ?? []), i])
  }
  return [...groups.entries()]
    .map(([key, items]) => {
      const points = items
        .map((i) => ({
          receiptId: i.receiptId,
          date: i.date,
          store: i.store,
          // Vertailu kappalehinnoilla: 2 × 1,19 € on edelleen 1,19 €/kpl
          price: round2(i.price / i.quantity),
          normal: round2((i.price + i.discount) / i.quantity),
          discount: round2(i.discount / i.quantity),
          percent: i.percent,
          quantity: i.quantity,
        }))
        .sort((a, b) => a.date.localeCompare(b.date))
      const prices = points.map((p) => p.price)
      return {
        key,
        name: mostCommon(items.map((i) => i.name.trim())),
        points,
        min: Math.min(...prices),
        max: Math.max(...prices),
        avg: round2(prices.reduce((s, p) => s + p, 0) / prices.length),
        last: points[points.length - 1],
      }
    })
    .sort((a, b) => b.points.length - a.points.length || b.last.date.localeCompare(a.last.date))
}

/* ---------- Budjetti ---------- */

export type BudgetStatus = {
  budget: number
  spent: number
  /** Jäljellä (negatiivinen = ylitetty) */
  remaining: number
  /** Käytetty osuus 0–1+ */
  used: number
  /** Vain kuluvalle kuulle: päiviä jäljellä tänään mukaan lukien */
  daysLeft: number | null
  /** Vain kuluvalle kuulle: paljonko voi käyttää per päivä loppukuun */
  perDay: number | null
  /** Vain kuluvalle kuulle: arvio kuun lopun menoista nykyisellä tahdilla */
  forecast: number | null
}

const daysInMonth = (key: MonthKey) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

/** Budjetin tilanne kuukaudelle. today = "YYYY-MM-DD" (kuluva päivä). */
export function budgetStatus(budget: number, spent: number, month: MonthKey, today: string): BudgetStatus {
  const remaining = round2(budget - spent)
  const base = { budget, spent, remaining, used: budget > 0 ? spent / budget : 0 }
  if (monthKeyOf(today) !== month) return { ...base, daysLeft: null, perDay: null, forecast: null }

  const day = Number(today.slice(8, 10))
  const total = daysInMonth(month)
  const daysLeft = total - day + 1
  return {
    ...base,
    daysLeft,
    perDay: remaining > 0 ? round2(remaining / daysLeft) : 0,
    // Ensimmäisinä päivinä arvio heittelee liikaa, joten se näytetään vasta viikon jälkeen
    forecast: day >= 7 ? round2((spent / day) * total) : null,
  }
}
