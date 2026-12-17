/**
 * Ostohistoria: mitä ostetaan, kuinka usein ja millä hinnalla.
 * Ateria-avustaja käyttää näitä lukuja, joten laskenta tehdään täällä eikä mallissa.
 */
import { canonicalNames } from './productNames'
import type { Receipt } from './receipts'
import { nameKey, productHistories, type ProductHistory } from './stats'

export type PurchasedProduct = {
  key: string
  name: string
  categoryId: string | null
  /** Ostopäivien määrä: saman päivän ostot ovat yksi kerta */
  times: number
  lastDate: string
  /** Tyypillinen ostoväli päivinä; null, jos ostopäiviä on vain yksi */
  intervalDays: number | null
  /** Tyypillinen määrä (kpl tai kg) yhtenä ostopäivänä */
  typicalQuantity: number
  /** Arvio kappale- tai kilohinnasta ilman alennusta, jottei budjetti ylity */
  estimatedPrice: number
  weekly: boolean
}

/** Hinta-arvio lasketaan näin monesta viimeisimmästä ostosta */
const PRICE_SAMPLE = 5
/** Viikoittainen: vähintään näin monta kertaa, enintään näin pitkä väli ... */
const WEEKLY_MIN_TIMES = 3
const WEEKLY_MAX_INTERVAL = 10
/** ... ja ostettu viimeksi enintään näin monta päivää sitten */
const WEEKLY_MAX_AGE = 21

const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals

/** Mediaani, jotta yksittäinen poikkeava ostos ei vääristä lukua */
function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

function summarize({ key, name, points }: ProductHistory, categoryId: string | null, today: string): PurchasedProduct {
  const perDay = new Map<string, number>()
  for (const p of points) perDay.set(p.date, (perDay.get(p.date) ?? 0) + p.quantity)
  const dates = [...perDay.keys()].sort()
  const lastDate = dates[dates.length - 1]
  const gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d))
  const intervalDays = gaps.length ? Math.round(median(gaps)) : null

  return {
    key,
    name,
    categoryId,
    times: dates.length,
    lastDate,
    intervalDays,
    typicalQuantity: round(median([...perDay.values()]), 3),
    estimatedPrice: round(median(points.slice(-PRICE_SAMPLE).map((p) => p.normal)), 2),
    weekly:
      dates.length >= WEEKLY_MIN_TIMES &&
      intervalDays! <= WEEKLY_MAX_INTERVAL &&
      daysBetween(lastDate, today) <= WEEKLY_MAX_AGE,
  }
}

/** Viimeisin tuoteryhmä tuotenimeä kohden */
function latestCategories(receipts: Receipt[]) {
  const result = new Map<string, string>()
  for (const r of [...receipts].sort((a, b) => a.purchased_on.localeCompare(b.purchased_on))) {
    for (const i of r.receipt_items) {
      if (i.category_id) result.set(nameKey(i.name), i.category_id)
    }
  }
  return result
}

/** Kaikki ostetut tuotteet, useimmin ostettu ensin. today = "YYYY-MM-DD". */
export function purchaseHistory(receipts: Receipt[], today: string): PurchasedProduct[] {
  // Pantinpalautukset ja nollarivit eivät ole ostoksia
  const positive = receipts.map((r) => ({ ...r, receipt_items: r.receipt_items.filter((i) => Number(i.price) > 0) }))
  // Saman tuotteen eri kirjoitusasut lasketaan yhdeksi
  const names = canonicalNames(positive.flatMap((r) => r.receipt_items.map((i) => i.name)))
  const bought = positive.map((r) => ({
    ...r,
    receipt_items: r.receipt_items.map((i) => ({ ...i, name: names.get(i.name) ?? i.name })),
  }))
  const categories = latestCategories(bought)
  return productHistories(bought)
    .map((p) => summarize(p, categories.get(p.key) ?? null, today))
    .sort((a, b) => b.times - a.times || b.lastDate.localeCompare(a.lastDate))
}

export const weeklyStaples = (history: PurchasedProduct[]) => history.filter((p) => p.weekly)
