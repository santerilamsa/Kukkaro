import { check, db, fetchPages } from '../db'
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

export type SavedTransaction = {
  id: string
  paidOn: string
  amount: number
  counterparty: string
  message: string | null
  categoryId: string | null
  importId: string
}

type TransactionRow = {
  id: string
  paid_on: string
  amount: number | string
  counterparty: string
  message: string | null
  category_id: string | null
  import_id: string
}

/** Kaikki tallennetut tapahtumat, uusin ensin */
export async function fetchTransactions(): Promise<SavedTransaction[]> {
  const rows = await fetchPages<TransactionRow>((from, to) =>
    db()
      .from('bank_transactions')
      .select('id, paid_on, amount, counterparty, message, category_id, import_id', { count: 'exact' })
      .order('paid_on', { ascending: false })
      // Arkistointitunnus on käyttäjällä yksikäsitteinen, joten sivut eivät mene päällekkäin
      .order('archive_id', { ascending: false })
      .range(from, to),
  )
  return rows.map((r) => ({
    id: r.id,
    paidOn: r.paid_on,
    amount: Number(r.amount),
    counterparty: r.counterparty,
    message: r.message,
    categoryId: r.category_id,
    importId: r.import_id,
  }))
}

/** Yksi tuotu tiliote */
export type BankImport = { id: string; importedAt: string }

/** Tuodut tiliotteet, uusin ensin */
export async function fetchImports(): Promise<BankImport[]> {
  const rows = check(
    await db().from('bank_imports').select('id, imported_at').order('imported_at', { ascending: false }),
  ) as { id: string; imported_at: string }[]
  return rows.map((r) => ({ id: r.id, importedAt: r.imported_at }))
}

/** Poistaa tuonnin ja sen mukana (viiteavaimen cascade) kaikki sen tuomat tapahtumat */
export async function deleteImport(id: string): Promise<void> {
  check(await db().from('bank_imports').delete().eq('id', id).select('id').single())
}

/** Käsin tehty korjaus; null palauttaa tapahtuman luokittelemattomaksi */
export async function setTransactionCategory(id: string, categoryId: string | null): Promise<void> {
  check(
    await db()
      .from('bank_transactions')
      .update({ category_id: categoryId, category_source: categoryId === null ? null : 'manual' })
      .eq('id', id)
      // single() antaa virheen, jos riviä ei löytynyt eikä mitään muuttunut
      .select('id')
      .single(),
  )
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
