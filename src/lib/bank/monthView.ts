import { monthKeyOf, type CategoryRow, type MonthKey } from '../stats'
import type { BankImport, SavedTransaction, SpendingCategory } from './bankData'
import { normalize } from './categorize'
import { totalsOfTransactions, type BankTotals } from './preview'

/** Yksi kauppa tai saaja kategorian sisällä */
export type Payee = {
  name: string
  /** Kuukauden menot euroina; hyvitykset vähentävät */
  spent: number
  /** Yksittäiset tapahtumat, uusin ensin */
  transactions: SavedTransaction[]
}

export type BankCategoryRow = CategoryRow & { payees: Payee[] }

function payeesOf(transactions: readonly SavedTransaction[]): Payee[] {
  const groups = new Map<string, SavedTransaction[]>()
  for (const t of transactions) {
    const key = normalize(t.counterparty)
    const list = groups.get(key)
    if (list) list.push(t)
    else groups.set(key, [t])
  }
  return [...groups.values()]
    .map((list) => {
      const sorted = [...list].sort((a, b) => b.paidOn.localeCompare(a.paidOn))
      const cents = sorted.reduce((sum, t) => sum - Math.round(t.amount * 100), 0)
      return { name: sorted[0].counterparty, spent: cents / 100, transactions: sorted }
    })
    .sort((a, b) => b.spent - a.spent)
}

export type BankMonth = BankTotals & {
  transactions: SavedTransaction[]
  /** Menot kategorioittain, suurin ensin; luokittelemattomat menot omana rivinään */
  categoryRows: BankCategoryRow[]
}

export const latestMonth = (transactions: readonly SavedTransaction[]): MonthKey | null =>
  transactions.reduce<MonthKey | null>((latest, t) => {
    const key = monthKeyOf(t.paidOn)
    return latest === null || key > latest ? key : latest
  }, null)

export type ImportSummary = BankImport & { count: number; firstDate: string; lastDate: string }

/** Jokaisen tuonnin tapahtumien määrä ja aikaväli, jotta oikean tiliotteen tunnistaa */
export function importSummaries(
  imports: readonly BankImport[],
  transactions: readonly SavedTransaction[],
): ImportSummary[] {
  return imports.flatMap((i) => {
    const dates = transactions.filter((t) => t.importId === i.id).map((t) => t.paidOn).sort()
    return dates.length === 0 ? [] : [{ ...i, count: dates.length, firstDate: dates[0], lastDate: dates[dates.length - 1] }]
  })
}

export function bankMonth(
  all: readonly SavedTransaction[],
  categories: readonly SpendingCategory[],
  month: MonthKey,
): BankMonth {
  const transactions = all.filter((t) => monthKeyOf(t.paidOn) === month)
  const byId = new Map(categories.map((c) => [c.id, c]))
  const categoryOf = (t: SavedTransaction) => (t.categoryId ? byId.get(t.categoryId) : undefined)

  const sums = new Map<string | null, { name: string; cents: number; list: SavedTransaction[] }>()
  for (const t of transactions) {
    const category = categoryOf(t)
    // Sama sääntö kuin totalsOfTransactions: luokittelematon on meno, jos raha lähtee
    if (category ? category.kind !== 'expense' : t.amount > 0) continue
    const id = category?.id ?? null
    const row = sums.get(id) ?? { name: category?.name ?? 'Luokittelematta', cents: 0, list: [] }
    row.cents -= Math.round(t.amount * 100)
    row.list.push(t)
    sums.set(id, row)
  }

  return {
    ...totalsOfTransactions(
      transactions.map((t) => ({ amount: t.amount, category: categoryOf(t)?.name ?? null })),
      categories,
    ),
    transactions,
    categoryRows: [...sums]
      // Pelkkiä hyvityksiä sisältävälle ryhmälle ei piirretä palkkia
      .filter(([, r]) => r.cents > 0)
      .map(([id, r]) => ({
        id,
        name: r.name,
        spent: r.cents / 100,
        saved: 0,
        items: r.list.length,
        payees: payeesOf(r.list),
      }))
      .sort((a, b) => b.spent - a.spent),
  }
}
