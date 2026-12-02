import type { CategorizedTransaction, SpendingCategory } from './bankData'
import { categorize, type OwnRule } from './categorize'
import { looksLikeSPankki, parseSPankki, reconciles } from './spankki'

export type StatementPreview = {
  transactions: CategorizedTransaction[]
  /** Täsmääkö alkusaldo + tapahtumat loppusaldoon; null = ei voitu tarkistaa */
  reconciled: boolean | null
  firstDate: string
  lastDate: string
}

/** Tiliotteen tekstiriveistä tallennettavat, valmiiksi luokitellut tapahtumat. */
export function buildPreview(lines: string[], rules: readonly OwnRule[]): StatementPreview {
  if (!looksLikeSPankki(lines)) {
    throw new Error('Tiedosto ei näytä S-Pankin tiliotteelta.')
  }
  const statement = parseSPankki(lines)
  if (statement.transactions.length === 0) {
    throw new Error('Tiliotteelta ei löytynyt yhtään tapahtumaa.')
  }
  const dates = statement.transactions.map((t) => t.paidOn).sort()
  return {
    transactions: statement.transactions.map((t) => ({ ...t, ...categorize(t, rules) })),
    reconciled: reconciles(statement),
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
  }
}

export type BankTotals = { expenses: number; income: number; uncategorized: number }

/**
 * Menot ja tulot yhteensä. Omat siirrot eivät ole kumpaakaan, ja menokategoriaan
 * kuuluva hyvitys pienentää menoja. Luokittelematon tapahtuma lasketaan etumerkin mukaan.
 */
export function totalsOfTransactions(
  transactions: readonly Pick<CategorizedTransaction, 'amount' | 'category'>[],
  categories: readonly SpendingCategory[],
): BankTotals {
  const kinds = new Map(categories.map((c) => [c.name, c.kind]))
  let expenses = 0 // sentteinä
  let income = 0
  let uncategorized = 0
  for (const t of transactions) {
    const kind = (t.category !== null ? kinds.get(t.category) : undefined) ?? (t.amount > 0 ? 'income' : 'expense')
    const cents = Math.round(t.amount * 100)
    if (kind === 'expense') expenses -= cents
    else if (kind === 'income') income += cents
    if (t.category === null) uncategorized++
  }
  return { expenses: expenses / 100, income: income / 100, uncategorized }
}
