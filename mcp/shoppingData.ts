/*
 * Kuittien ja budjetin haku palvelimelle. Kuittikuvan polkua ei haeta lainkaan.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { check, fetchPages } from '../src/lib/pages'
import type { Category, Receipt } from '../src/lib/receipts'

export type ShoppingData = { receipts: Receipt[]; categories: Category[]; budget: number | null }

export type LoadShoppingData = () => Promise<ShoppingData>

export async function fetchShoppingData(supabase: SupabaseClient): Promise<ShoppingData> {
  const [categories, settings, receipts] = await Promise.all([
    supabase.from('categories').select('id, name').order('name'),
    // Lukijatili näkee omistajan rivin, omalla tilillä rivi on oma
    supabase.from('user_settings').select('monthly_budget').not('monthly_budget', 'is', null).limit(1),
    fetchPages<Receipt>((from, to) =>
      supabase
        .from('receipts')
        .select(
          'id, store, purchased_on, total, source, kind, receipt_items (name, category_id, quantity, price, discount_amount, discount_percent)',
          { count: 'exact' },
        )
        .order('purchased_on', { ascending: false })
        .order('id')
        .range(from, to),
    ),
  ])
  const budget = (check(settings) as { monthly_budget: number | string }[])[0]?.monthly_budget
  return { categories: check(categories) as Category[], budget: budget == null ? null : Number(budget), receipts }
}
