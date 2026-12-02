import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { translateAuthError } from '../lib/authErrors'

type Mode = 'login' | 'signup'

export default function Login() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    setInfo(null)

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(translateAuthError(error.message))
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        // Sivun oma osoite polkuineen ("https://…vercel.app/"), jotta se täsmää
        // Supabasen sallittujen uudelleenohjausosoitteiden listaan
        options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
      })
      if (error) setError(translateAuthError(error.message))
      else if (!data.session) {
        // Supabase vastaa samalla tavalla, vaikka tili olisi jo olemassa, joten ilmoituksen
        // pitää sopia molempiin tapauksiin eikä paljastaa, kenellä on tili
        setInfo(
          'Tarkista sähköpostisi ja vahvista osoite linkistä. Jos sinulla on jo tili tällä osoitteella, kirjaudu sisään.',
        )
        setMode('login')
      }
    }
    setBusy(false)
  }

  const isLogin = mode === 'login'

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>{isLogin ? 'Kirjaudu sisään' : 'Luo tili'}</h1>
        <p className="muted">Ostostenseuranta – kuitit, menot ja säästöt.</p>

        <label className="field">
          <span>Sähköposti</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Salasana</span>
          <input
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {info && <p className="alert alert-info" role="status">{info}</p>}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Hetki…' : isLogin ? 'Kirjaudu' : 'Luo tili'}
        </button>

        <button
          type="button"
          className="btn btn-link"
          onClick={() => {
            setMode(isLogin ? 'signup' : 'login')
            setError(null)
          }}
        >
          {isLogin ? 'Eikö sinulla ole tiliä? Luo tili' : 'Onko sinulla jo tili? Kirjaudu'}
        </button>
      </form>
    </div>
  )
}
