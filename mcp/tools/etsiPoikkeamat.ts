/* Poikkeamat uusissa tapahtumissa. Säännöt lasketaan koodissa; malli vain arvioi tulokset. */

import { normalize } from '../../src/lib/bank/categorize'
import { findRecurring } from '../../src/lib/bank/recurring'
import type { BankData, Transaction } from '../data'
import { newTransactions } from '../newTransactions'

/** Iso kulu: yli tämän euroina ja vähintään näin monta kertaa saajan tavalliseen verrattuna tai uusi saaja */
export const LARGE_LIMIT = 100
export const LARGE_FACTOR = 3
/** Näin lyhyt sarja on vielä uusi toistuva maksu */
const NEW_SERIES_MAX = 3

export type Anomaly = {
  tyyppi: 'uusi toistuva maksu' | 'hinnanmuutos' | 'mahdollinen tuplaveloitus' | 'iso kulu'
  saaja: string
  summa: number
  paiva: string
  selite: string
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const euros = (n: number) => `${n.toFixed(2).replace('.', ',')} €`

export function etsiPoikkeamat(data: BankData, reportedUntil: string | null) {
  const { transactions, categories } = data
  const fresh = newTransactions(data, reportedUntil).transactions
  const freshIds = new Set(fresh.map((t) => t.id))
  const transfers = new Set(categories.filter((c) => c.kind === 'transfer').map((c) => c.id))
  const isExpense = (t: Transaction) => t.amount < 0 && !(t.categoryId && transfers.has(t.categoryId))
  const expenses = transactions.filter(isExpense)
  const freshExpenses = fresh.filter(isExpense)
  const found: Anomaly[] = []

  for (const r of findRecurring(transactions, categories)) {
    const isNew = freshExpenses.some((t) => t.paidOn === r.lastDate && normalize(t.counterparty) === normalize(r.counterparty))
    if (!isNew || !r.active) continue
    const base = { saaja: r.counterparty, summa: r.amount, paiva: r.lastDate }
    if (r.count <= NEW_SERIES_MAX) {
      found.push({ tyyppi: 'uusi toistuva maksu', ...base, selite: `${r.count} veloitusta kuukauden välein alkaen ${r.firstDate}` })
      continue
    }
    // Vaihteleva lasku (esim. sähkö) ei ole hinnanmuutos: aiemman hinnan pitää olla pysynyt samana
    const [earlier, previous, last] = r.amounts.slice(-3)
    if (earlier === previous && previous !== last) {
      found.push({ tyyppi: 'hinnanmuutos', ...base, selite: `${euros(previous)} → ${euros(last)}` })
    }
  }

  const sameDay = new Map<string, Transaction[]>()
  for (const t of expenses) {
    const key = `${normalize(t.counterparty)}|${t.paidOn}|${t.amount}`
    sameDay.set(key, [...(sameDay.get(key) ?? []), t])
  }
  for (const group of sameDay.values()) {
    if (group.length < 2 || !group.some((t) => freshIds.has(t.id))) continue
    const [t] = group
    found.push({
      tyyppi: 'mahdollinen tuplaveloitus',
      saaja: t.counterparty,
      summa: -t.amount,
      paiva: t.paidOn,
      selite: `sama summa ${group.length} kertaa samana päivänä`,
    })
  }

  for (const t of freshExpenses) {
    const amount = -t.amount
    if (amount <= LARGE_LIMIT) continue
    const earlier = expenses
      .filter((e) => !freshIds.has(e.id) && normalize(e.counterparty) === normalize(t.counterparty))
      .map((e) => -e.amount)
    if (earlier.length > 0 && amount < median(earlier) * LARGE_FACTOR) continue
    found.push({
      tyyppi: 'iso kulu',
      saaja: t.counterparty,
      summa: amount,
      paiva: t.paidOn,
      selite: earlier.length === 0 ? 'uusi saaja' : `tavallisesti noin ${euros(median(earlier))}`,
    })
  }

  return { uusiaTapahtumia: fresh.length, poikkeamat: found }
}
