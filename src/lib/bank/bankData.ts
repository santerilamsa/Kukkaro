import { check, db } from '../db'
import type { Categorization, CategoryKind, OwnRule } from './categorize'
import type { BankTransaction } from './types'

export type SpendingCategory = { id: string; name: string; kind: CategoryKind }

export async function fetchSpendingCategories(): Promise<SpendingCategory[]> {
  return check(await db().from('spending_categories').select('id, name, kind').order('name')) as SpendingCategory[]
}

/** Käyttäjän omat säännöt luokittelijan ymmärtämässä muodossa */
export async function fetchOwnRules(): Promise<OwnRule[]> {
  const rows = check(
    await db().from('category_rules').select('keyword, spending_categories (name)').order('keyword'),
  ) as unknown as { keyword: string; spending_categories: { name: string } }[]
  return rows.map((r) => ({ keyword: r.keyword, category: r.spending_categories.name }))
}

export type CategorizedTransaction = BankTransaction & Categorization

export type ImportResult = { added: number; skipped: number }

/**
 * Tallentaa tiliotteen tapahtumat yhtenä tietokantakutsuna.
 * Jo aiemmin tuodut (sama arkistointitunnus) ohitetaan.
 */
export async function importTransactions(
  transactions: CategorizedTransaction[],
  categories: SpendingCategory[],
): Promise<ImportResult> {
  if (transactions.length === 0) return { added: 0, skipped: 0 }
  const ids = new Map(categories.map((c) => [c.name, c.id]))
  const rows = transactions.map((t) => {
    const categoryId = t.category === null ? null : (ids.get(t.category) ?? null)
    return {
      archive_id: t.archiveId,
      booked_on: t.bookedOn,
      paid_on: t.paidOn,
      amount: t.amount,
      counterparty: t.counterparty,
      message: t.message,
      tx_type: t.type,
      category_id: categoryId,
      category_source: categoryId === null ? null : t.source,
    }
  })
  return check(
    await db().rpc('import_bank_transactions', { p_bank: transactions[0].bank, p_rows: rows }),
  ) as ImportResult
}
