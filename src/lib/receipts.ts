import { supabase } from './supabase'

export type Category = { id: string; name: string }

export type ReceiptItem = {
  id?: string
  name: string
  category_id: string | null
  /** Kappaletta tai kiloa; oletus 1 */
  quantity: number
  /** Rivin maksettu summa (määrä × kappalehinta, alennus vähennetty) */
  price: number
  discount_amount: number
  discount_percent: number | null
}

export type Receipt = {
  id: string
  store: string | null
  purchased_on: string
  total: number
  source: 'manual' | 'image'
  /** receipt = kokonainen kuitti, single = yksittäinen ostos */
  kind: ReceiptKind
  receipt_items: ReceiptItem[]
}

export type ReceiptKind = 'receipt' | 'single'

export type ReceiptInput = {
  /** Käytetään vain uutta luodessa; muokkaus säilyttää tyypin */
  kind?: ReceiptKind
  /** Käytetään vain uutta luodessa: luettiinko kuitti kuvasta */
  source?: 'manual' | 'image'
  store: string
  purchased_on: string
  items: Omit<ReceiptItem, 'id'>[]
}

function db() {
  if (!supabase) throw new Error('Supabasea ei ole määritetty')
  return supabase
}

function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}

export async function fetchCategories(): Promise<Category[]> {
  return check(await db().from('categories').select('id, name').order('name'))
}

const receiptSelect =
  'id, store, purchased_on, total, source, kind, receipt_items (id, name, category_id, quantity, price, discount_amount, discount_percent)'

/** Supabase palauttaa oletuksena enintään näin monta riviä yhdellä haulla */
const PAGE_SIZE = 1000

type PageResult = { data: unknown; error: { message: string } | null; count?: number | null }

/** Hakee rivit sivuittain, kunnes kaikki (tai enintään `max`) on saatu */
async function fetchPages<T>(query: (from: number, to: number) => PromiseLike<PageResult>, max = Infinity) {
  const all: T[] = []
  for (;;) {
    const size = Math.min(PAGE_SIZE, max - all.length)
    const result = await query(all.length, all.length + size - 1)
    const page = check(result) as T[]
    all.push(...page)
    // Kokonaismäärä kertoo lopun myös, jos palvelimen sivuraja on PAGE_SIZE:a pienempi
    const done = result.count != null ? all.length >= result.count : page.length < size
    if (done || page.length === 0 || all.length >= max) return all
  }
}

/** Kaikki kuitit, uusin ensin. Haetaan sivuittain, jotta vanhimmat eivät jää pois. */
export function fetchReceipts(): Promise<Receipt[]> {
  return fetchPages<Receipt>((from, to) =>
    db()
      .from('receipts')
      .select(receiptSelect, { count: 'exact' })
      .order('purchased_on', { ascending: false })
      .order('created_at', { ascending: false })
      // Yksikäsitteinen järjestys, ettei sama rivi osu kahdelle sivulle
      .order('id')
      .range(from, to),
  )
}

export async function fetchReceipt(id: string): Promise<Receipt> {
  return check(await db().from('receipts').select(receiptSelect).eq('id', id).single()) as Receipt
}

const totalOf = (items: ReceiptInput['items']) =>
  Math.round(items.reduce((sum, i) => sum + i.price, 0) * 100) / 100

/**
 * Luo uuden kuitin tai korvaa olemassa olevan kuitin tiedot ja rivit.
 * Tietokantafunktio save_receipt tekee kaiken yhtenä tapahtumana.
 */
export async function saveReceipt(input: ReceiptInput, id?: string): Promise<string> {
  return check<string>(
    await db().rpc('save_receipt', {
      p_receipt_id: id ?? null,
      p_store: input.store.trim() || null,
      p_purchased_on: input.purchased_on,
      p_total: totalOf(input.items),
      p_kind: input.kind ?? 'receipt',
      p_source: input.source ?? 'manual',
      p_items: input.items,
    }),
  )
}

export async function deleteReceipt(id: string): Promise<void> {
  check(await db().from('receipts').delete().eq('id', id))
}

export const savedOf = (r: Receipt) =>
  r.receipt_items.reduce((sum, i) => sum + Number(i.discount_amount), 0)

/* ---------- Ehdotukset lomakkeisiin ---------- */

export type Suggestions = {
  /** Aiemmin käytetyt kaupat, useimmin käytetty ensin */
  stores: string[]
  /** Aiemmin ostetut tuotteet: nimi ja viimeksi käytetty tuoteryhmä */
  products: { name: string; categoryId: string | null }[]
}

const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fi')

/** Kaupat ja tuotteet aiemmista ostoksista, jotta niitä ei tarvitse kirjoittaa uudelleen. */
export async function fetchSuggestions(): Promise<Suggestions> {
  const [storeRows, itemRows] = await Promise.all([
    fetchPages<{ store: string }>((from, to) =>
      db().from('receipts').select('store', { count: 'exact' }).not('store', 'is', null).order('id').range(from, to),
    ),
    // Tuotenimiin riittävät uusimmat rivit
    fetchPages<{ name: string; category_id: string | null }>(
      (from, to) =>
        db()
          .from('receipt_items')
          .select('name, category_id, created_at')
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      2000,
    ),
  ])

  const storeCounts = new Map<string, { name: string; count: number }>()
  for (const { store } of storeRows) {
    if (!store.trim()) continue
    const k = key(store)
    const s = storeCounts.get(k) ?? { name: store.trim(), count: 0 }
    s.count++
    storeCounts.set(k, s)
  }

  // Uusin ensin, joten ensimmäinen osuma on viimeksi käytetty nimi ja ryhmä
  const products = new Map<string, { name: string; categoryId: string | null }>()
  for (const i of itemRows) {
    const k = key(i.name)
    if (k && !products.has(k)) products.set(k, { name: i.name.trim(), categoryId: i.category_id })
  }

  return {
    stores: [...storeCounts.values()].sort((a, b) => b.count - a.count).map((s) => s.name),
    products: [...products.values()].sort((a, b) => a.name.localeCompare(b.name, 'fi')),
  }
}

/** Löytääkö tuotteen aiemmista ostoksista (kirjainkoosta riippumatta) */
export const findProduct = (s: Suggestions | null, name: string) =>
  s?.products.find((p) => key(p.name) === key(name))

/* ---------- Käyttäjän asetukset ---------- */

/** Kuukausibudjetti euroina, tai null jos budjetti ei ole käytössä */
export async function fetchMonthlyBudget(): Promise<number | null> {
  const row = check(
    await db().from('user_settings').select('monthly_budget').maybeSingle(),
  ) as { monthly_budget: number | string | null } | null
  return row?.monthly_budget != null ? Number(row.monthly_budget) : null
}

/** Asettaa budjetin; null poistaa budjetin käytöstä */
export async function saveMonthlyBudget(amount: number | null): Promise<void> {
  const userId = (await db().auth.getSession()).data.session?.user.id
  if (!userId) throw new Error('Kirjaudu ensin sisään')
  check(
    await db()
      .from('user_settings')
      .upsert(
        { user_id: userId, monthly_budget: amount, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      ),
  )
}
