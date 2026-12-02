import type { SavedTransaction, SpendingCategory } from './bankData'
import { normalize } from './categorize'

/*
 * Toistuvat kuukausimaksut (tilaukset, laskut, vuokra). Maksu on toistuva, kun samalle
 * saajalle on mennyt suunnilleen sama summa noin kuukauden välein useita kertoja peräkkäin.
 * Ruokaostokset eivät täytä ehtoa, koska niitä on samalle kaupalle tiheämmin ja eri summilla.
 */

/** Kuukausiväli päivinä; viikonloput ja lyhyt helmikuu siirtävät veloituspäivää */
const MIN_GAP = 25
const MAX_GAP = 36
/** Summan sallittu muutos edelliseen veloitukseen (esim. sähkölasku tai hinnankorotus) */
const AMOUNT_TOLERANCE = 0.2
const MIN_CHARGES = 3
/** Tilaukset-kategoriaan merkitylle riittää vähemmän näyttöä */
const MIN_CHARGES_SUBSCRIPTION = 2
/** Näin monta päivää edellisestä veloituksesta ilman uutta = todennäköisesti päättynyt */
const ENDED_AFTER = 45

export type Recurring = {
  counterparty: string
  categoryId: string | null
  /** Viimeisimmän veloituksen summa euroina (positiivinen) */
  amount: number
  /** Veloitusten määrä katkeamattomassa sarjassa */
  count: number
  firstDate: string
  lastDate: string
  /** Edellisen veloituksen summa, jos hinta on muuttunut */
  previousAmount: number | null
  active: boolean
}

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

const similar = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * AMOUNT_TOLERANCE

/**
 * Jakaa saajan veloitukset sarjoiksi summan perusteella, jotta saman saajan eri tilaukset
 * (esim. kaksi sovelluskaupan tilausta) tunnistetaan erikseen. Veloitukset vanhimmasta uusimpaan.
 */
function seriesByAmount(charges: SavedTransaction[]) {
  const series: SavedTransaction[][] = []
  for (const charge of charges) {
    const amount = -charge.amount
    // Lähimmän summan sarja
    const match = series
      .map((s) => ({ s, diff: Math.abs(-s[s.length - 1].amount - amount) }))
      .filter(({ s }) => similar(-s[s.length - 1].amount, amount))
      .sort((a, b) => a.diff - b.diff)[0]
    if (match) match.s.push(charge)
    else series.push([charge])
  }
  return series
}

/** Sarjan lopusta se osa, jossa veloitusten väli on koko ajan noin kuukausi */
function monthlyTail(charges: SavedTransaction[]) {
  let start = charges.length - 1
  while (start > 0) {
    const gap = days(charges[start - 1].paidOn, charges[start].paidOn)
    if (gap < MIN_GAP || gap > MAX_GAP) break
    start--
  }
  return charges.slice(start)
}

/**
 * Toistuvat maksut: voimassa olevat ensin, suurin ensin. Päättyminen päätellään suhteessa
 * uusimpaan tuotuun tapahtumaan, ei tähän päivään, koska tiliotteet tuodaan jälkikäteen.
 */
export function findRecurring(
  transactions: readonly SavedTransaction[],
  categories: readonly SpendingCategory[],
): Recurring[] {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const latest = transactions.reduce((max, t) => (t.paidOn > max ? t.paidOn : max), '')

  const payees = new Map<string, SavedTransaction[]>()
  for (const t of transactions) {
    // Tulot ja siirrot omalle tilille eivät ole maksuja
    if (t.amount >= 0 || (t.categoryId && byId.get(t.categoryId)?.kind === 'transfer')) continue
    const key = normalize(t.counterparty)
    const list = payees.get(key)
    if (list) list.push(t)
    else payees.set(key, [t])
  }

  const found: Recurring[] = []
  for (const list of payees.values()) {
    list.sort((a, b) => a.paidOn.localeCompare(b.paidOn))
    for (const series of seriesByAmount(list)) {
      const tail = monthlyTail(series)
      const last = tail[tail.length - 1]
      const subscription = last.categoryId !== null && byId.get(last.categoryId)?.name === 'Tilaukset'
      if (tail.length < (subscription ? MIN_CHARGES_SUBSCRIPTION : MIN_CHARGES)) continue
      const amount = -last.amount
      const previous = -tail[tail.length - 2].amount
      found.push({
        counterparty: last.counterparty,
        categoryId: last.categoryId,
        amount,
        count: tail.length,
        firstDate: tail[0].paidOn,
        lastDate: last.paidOn,
        previousAmount: previous === amount ? null : previous,
        active: days(last.paidOn, latest) <= ENDED_AFTER,
      })
    }
  }
  return found.sort((a, b) => Number(b.active) - Number(a.active) || b.amount - a.amount)
}

/** Voimassa olevien maksujen summa kuukaudessa; lasketaan sentteinä */
export const monthlyTotal = (recurring: readonly Recurring[]) =>
  recurring.reduce((sum, r) => (r.active ? sum + Math.round(r.amount * 100) : sum), 0) / 100
