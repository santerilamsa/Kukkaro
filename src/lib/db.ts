import { supabase } from './supabase'

export { check, fetchPages } from './pages'

export function db() {
  if (!supabase) throw new Error('Supabasea ei ole määritetty')
  return supabase
}
