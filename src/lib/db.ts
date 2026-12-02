import { supabase } from './supabase'

export function db() {
  if (!supabase) throw new Error('Supabasea ei ole määritetty')
  return supabase
}

export function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}
