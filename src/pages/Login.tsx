import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Mode = 'login' | 'signup'

// Supabasen englanninkieliset virheet suomeksi
function translateError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'Väärä sähköposti tai salasana.'
  if (message.includes('Email not confirmed')) return 'Vahvista ensin sähköpostiosoitteesi sähköpostiin tulleesta linkistä.'
  if (message.includes('User already registered')) return 'Tällä sähköpostilla on jo tili. Kirjaudu sisään.'
  if (message.includes('Password should be at least')) return 'Salasanan pitää olla vähintään 6 merkkiä.'
  if (message.toLowerCase().includes('rate limit')) return 'Liian monta yritystä. Odota hetki ja yritä uudelleen.'
  return message
}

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
      if (error) setError(translateError(error.message))
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        // Sivun oma osoite polkuineen ("https://…vercel.app/"), jotta se täsmää
        // Supabasen sallittujen uudelleenohjausosoitteiden listaan
        options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
      })
      if (error) setError(translateError(error.message))
      else if (!data.session) {
        setInfo('Tili luotu! Vahvista sähköpostiosoitteesi sähköpostiin tulleesta linkistä ja kirjaudu sitten sisään.')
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
