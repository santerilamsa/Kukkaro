import { useEffect, useState, type ReactNode } from 'react'
import { openedFromRecoveryLink, supabase } from '../lib/supabase'
import { AuthContext, type AuthState } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Pick<AuthState, 'session' | 'loading'>>({
    session: null,
    loading: Boolean(supabase),
  })
  const [recovery, setRecovery] = useState(openedFromRecoveryLink)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, loading: false })
    })
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
      setState({ session, loading: false })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ ...state, recovery, endRecovery: () => setRecovery(false) }}>
      {children}
    </AuthContext.Provider>
  )
}
