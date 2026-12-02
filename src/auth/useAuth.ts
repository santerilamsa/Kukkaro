import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type AuthState = {
  session: Session | null
  loading: boolean
  /** Käyttäjä tuli salasanan palautuslinkistä ja asettaa uutta salasanaa */
  recovery: boolean
  endRecovery: () => void
}

export const AuthContext = createContext<AuthState>({
  session: null,
  loading: true,
  recovery: false,
  endRecovery: () => {},
})

export const useAuth = () => useContext(AuthContext)

export async function signOut() {
  await supabase?.auth.signOut()
}
