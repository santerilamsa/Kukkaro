/*
 * Tiliotedatan haku palvelimelle. Viestikenttää ei haeta lainkaan, joten se ei voi päätyä mallille.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { SavedTransaction, SpendingCategory } from '../src/lib/bank/bankData'
import { check, fetchPages } from '../src/lib/pages'

/** Sama muoto kuin sovelluksessa, joten src/lib/bank-laskenta toimii sellaisenaan */
export type Transaction = SavedTransaction & { type: string | null }

export type BankData = { transactions: Transaction[]; categories: SpendingCategory[] }

export type LoadBankData = () => Promise<BankData>

type Row = {
  id: string
  paid_on: string
  amount: number | string
  counterparty: string
  tx_type: string | null
  category_id: string | null
  category_source: string | null
  import_id: string
}

export async function fetchBankData(supabase: SupabaseClient): Promise<BankData> {
  const [categories, rows] = await Promise.all([
    supabase.from('spending_categories').select('id, name, kind').order('name'),
    fetchPages<Row>((from, to) =>
      supabase
        .from('bank_transactions')
        .select('id, paid_on, amount, counterparty, tx_type, category_id, category_source, import_id', {
          count: 'exact',
        })
        .order('paid_on', { ascending: false })
        .order('archive_id', { ascending: false })
        .range(from, to),
    ),
  ])
  return {
    categories: check(categories) as SpendingCategory[],
    transactions: rows.map((r) => ({
      id: r.id,
      paidOn: r.paid_on,
      amount: Number(r.amount),
      counterparty: r.counterparty,
      message: null,
      type: r.tx_type,
      categoryId: r.category_id,
      importId: r.import_id,
      ...(r.category_source === 'manual' && { manual: true }),
    })),
  }
}
