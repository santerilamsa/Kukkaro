import { createClient } from '@supabase/supabase-js'
import { isRecoveryLink } from './authLink'

/** Luetaan ennen asiakkaan luontia, koska Supabase tyhjentää osoitteen tunnisteet */
export const openedFromRecoveryLink = typeof window !== 'undefined' && isRecoveryLink(window.location.hash)

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

// Jos ympäristömuuttujia ei ole asetettu, sovellus näyttää ohjeen eikä kaadu.
export const supabase = supabaseConfigured ? createClient(url!, anonKey!) : null
