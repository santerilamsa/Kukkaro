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
/** Näin monta veloitusta kuukaudessa tekee saajasta tiheän, kuten ruokakaupan */
const DENSE_PER_MONTH = 1.5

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
  /** Sarjan veloitukset euroina, vanhin ensin */
  amounts: number[]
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

/** Tyypillinen kuukausiväli päivinä */
const MONTH = 30.4

/**
 * Kuukauden välein toistuva ketju, joka päättyy veloitukseen `end`. Väliin osuvat ylimääräiset
 * veloitukset ohitetaan; jos ehdokkaita on useita, valitaan lähimpänä kuukautta oleva.
 */
function chainEndingAt(charges: SavedTransaction[], end: number) {
  const chain = [end]
  for (let i = end; ; i = chain[0]) {
    let best = -1
    let bestOff = Infinity
    for (let j = i - 1; j >= 0; j--) {
      const gap = days(charges[j].paidOn, charges[i].paidOn)
      if (gap > MAX_GAP) break
      if (gap >= MIN_GAP && Math.abs(gap - MONTH) < bestOff) [best, bestOff] = [j, Math.abs(gap - MONTH)]
    }
    if (best < 0) break
    chain.unshift(best)
  }
  return chain
}

/** Kuinka paljon ketjun välit ja summat poikkeavat tasaisesta kuukausimaksusta, keskimäärin */
function irregularity(chain: SavedTransaction[]) {
  const steps = chain.slice(1).map((t, i) => {
    const previous = chain[i]
    return Math.abs(days(previous.paidOn, t.paidOn) - MONTH) + (Math.abs(t.amount - previous.amount) / -t.amount) * 100
  })
  return steps.reduce((s, v) => s + v, 0) / Math.max(steps.length, 1)
}

/** Onko saajalle veloituksia selvästi useammin kuin kerran kuussa? */
function isDense(charges: SavedTransaction[]) {
  const months = days(charges[0].paidOn, charges[charges.length - 1].paidOn) / MONTH + 1
  return charges.length / months > DENSE_PER_MONTH
}

/** Pysyykö hinta samana lukuun ottamatta enintään yhtä muutosta? */
const steadyPrice = (chain: SavedTransaction[]) =>
  chain.filter((t, i) => i > 0 && t.amount !== chain[i - 1].amount).length <= 1

/**
 * Sarjan paras kuukausiketju tai null. Ylimääräisiä veloituksia saa ketjun alusta lähtien olla
 * enintään puolet ketjun pituudesta, jottei tiheistä ostoksista poimita näennäistä tilausta.
 * Voimassa oleva ketju voittaa, sitten pisin ja tasaisin.
 */
function bestChain(
  charges: SavedTransaction[],
  minimum: (last: SavedTransaction) => number,
  latest: string,
  dense: boolean,
) {
  const candidates = charges.flatMap((_, end) => {
    const indexes = chainEndingAt(charges, end)
    const chain = indexes.map((i) => charges[i])
    const extra = charges.length - indexes[0] - chain.length
    if (chain.length < minimum(chain[chain.length - 1]) || extra * 2 > chain.length) return []
    // Tiheältä saajalta löytyy sattumalta kuukauden välein samankokoisia ostoksia, mutta ei samaa hintaa
    if (dense && !steadyPrice(chain)) return []
    const last = chain[chain.length - 1].paidOn
    return [{ chain, last, active: days(last, latest) <= ENDED_AFTER, off: irregularity(chain) }]
  })
  candidates.sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      b.chain.length - a.chain.length ||
      a.off - b.off ||
      b.last.localeCompare(a.last),
  )
  return candidates[0] ?? null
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

  const minimum = (last: SavedTransaction) =>
    last.categoryId !== null && byId.get(last.categoryId)?.name === 'Tilaukset'
      ? MIN_CHARGES_SUBSCRIPTION
      : MIN_CHARGES

  const found: Recurring[] = []
  for (const list of payees.values()) {
    list.sort((a, b) => a.paidOn.localeCompare(b.paidOn))
    const dense = isDense(list)
    for (const series of seriesByAmount(list)) {
      const best = bestChain(series, minimum, latest, dense)
      if (!best) continue
      const { chain } = best
      const last = chain[chain.length - 1]
      const amount = -last.amount
      const previous = -chain[chain.length - 2].amount
      found.push({
        counterparty: last.counterparty,
        categoryId: last.categoryId,
        amount,
        count: chain.length,
        firstDate: chain[0].paidOn,
        lastDate: last.paidOn,
        previousAmount: previous === amount ? null : previous,
        amounts: chain.map((t) => -t.amount),
        active: best.active,
      })
    }
  }
  return found.sort((a, b) => Number(b.active) - Number(a.active) || b.amount - a.amount)
}

/** Voimassa olevien maksujen summa kuukaudessa; lasketaan sentteinä */
export const monthlyTotal = (recurring: readonly Recurring[]) =>
  recurring.reduce((sum, r) => (r.active ? sum + Math.round(r.amount * 100) : sum), 0) / 100
