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

/** Tallennettu sääntö näytettäväksi ja poistettavaksi */
export type SavedRule = { id: string; keyword: string; categoryId: string }

type RuleRow = { id: string; keyword: string; category_id: string }

const toRule = (r: RuleRow): SavedRule => ({ id: r.id, keyword: r.keyword, categoryId: r.category_id })

export async function fetchRules(): Promise<SavedRule[]> {
  const rows = check(await db().from('category_rules').select('id, keyword, category_id').order('keyword'))
  return (rows as RuleRow[]).map(toRule)
}

/** Luo säännön tai vaihtaa saman hakusanan kategorian */
export async function saveRule(keyword: string, categoryId: string): Promise<SavedRule> {
  const row = check(
    await db()
      .from('category_rules')
      .upsert({ keyword, category_id: categoryId }, { onConflict: 'user_id,keyword' })
      .select('id, keyword, category_id')
      .single(),
  )
  return toRule(row as unknown as RuleRow)
}

/** Poistaa säännön; jo luokiteltuihin tapahtumiin ei kosketa */
export async function deleteRule(id: string): Promise<void> {
  check(await db().from('category_rules').delete().eq('id', id).select('id').single())
}

/** Osoitteen pituus on rajallinen, joten tunnisteet lähetetään erissä */
const ID_BATCH = 100

/** Asettaa säännön kategorian tapahtumille. Saman voi ajaa uudelleen, jos jokin erä epäonnistui. */
export async function applyRule(ids: string[], categoryId: string): Promise<void> {
  for (let from = 0; from < ids.length; from += ID_BATCH) {
    check(
      await db()
        .from('bank_transactions')
        .update({ category_id: categoryId, category_source: 'own' })
        .in('id', ids.slice(from, from + ID_BATCH)),
    )
  }
}

export type SavedTransaction = {
  id: string
  paidOn: string
  amount: number
  counterparty: string
  message: string | null
  categoryId: string | null
  importId: string
  /** Kategoria on korjattu käsin, joten uusi sääntö ei saa vaihtaa sitä toiseksi */
  manual?: boolean
}

type TransactionRow = {
  id: string
  paid_on: string
  amount: number | string
  counterparty: string
  message: string | null
  category_id: string | null
  category_source?: string | null
  import_id: string
}

/** Kaikki tallennetut tapahtumat, uusin ensin */
export async function fetchTransactions(): Promise<SavedTransaction[]> {
  const rows = await fetchPages<TransactionRow>((from, to) =>
    db()
      .from('bank_transactions')
      .select('id, paid_on, amount, counterparty, message, category_id, category_source, import_id', { count: 'exact' })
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
    ...(r.category_source === 'manual' && { manual: true }),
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

/** Kaikki tiliotteisiin liittyvät omat tiedot sellaisinaan varmuuskopiota varten */
export async function fetchBankBackup() {
  const all = (table: string) =>
    fetchPages<Record<string, unknown>>((from, to) =>
      db().from(table).select('*', { count: 'exact' }).order('id').range(from, to),
    )
  const [spending_categories, bank_imports, bank_transactions, category_rules] = await Promise.all([
    all('spending_categories'),
    all('bank_imports'),
    all('bank_transactions'),
    all('category_rules'),
  ])
  return { spending_categories, bank_imports, bank_transactions, category_rules }
}
