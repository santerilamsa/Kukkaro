import { supabase } from './supabase'

export function db() {
  if (!supabase) throw new Error('Supabasea ei ole määritetty')
  return supabase
}

export function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}

/** Supabase palauttaa oletuksena enintään näin monta riviä yhdellä haulla */
const PAGE_SIZE = 1000

type PageResult = { data: unknown; error: { message: string } | null; count?: number | null }

/** Hakee rivit sivuittain, kunnes kaikki (tai enintään `max`) on saatu */
export async function fetchPages<T>(query: (from: number, to: number) => PromiseLike<PageResult>, max = Infinity) {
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
