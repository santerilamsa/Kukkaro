import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { translateAuthError } from '../lib/authErrors'
import { authLinkError } from '../lib/authLink'
import { MIN_PASSWORD_LENGTH } from '../lib/password'

type Mode = 'login' | 'signup' | 'reset'

const titles: Record<Mode, string> = { login: 'Kirjaudu sisään', signup: 'Luo tili', reset: 'Unohtunut salasana' }
const submitLabels: Record<Mode, string> = { login: 'Kirjaudu', signup: 'Luo tili', reset: 'Lähetä linkki' }

// Sivun oma osoite polkuineen ("https://…vercel.app/"), jotta se täsmää
// Supabasen sallittujen uudelleenohjausosoitteiden listaan
const appUrl = () => `${window.location.origin}${window.location.pathname}`

export default function Login() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(() => authLinkError(window.location.hash))
  const [info, setInfo] = useState<string | null>(null)

  // Virheellisen linkin tiedot pois osoitteesta, ettei reititys tulkitse niitä sivuksi
  useEffect(() => {
    if (authLinkError(window.location.hash)) window.history.replaceState(null, '', appUrl())
  }, [])

  function changeMode(next: Mode) {
    setMode(next)
    setError(null)
    setInfo(null)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    setInfo(null)

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(translateAuthError(error.message))
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: appUrl() },
      })
      if (error) setError(translateAuthError(error.message))
      else if (!data.session) {
        // Supabase vastaa samalla tavalla, vaikka tili olisi jo olemassa, joten ilmoituksen
        // pitää sopia molempiin tapauksiin eikä paljastaa, kenellä on tili
        setMode('login')
        setInfo(
          'Tarkista sähköpostisi ja vahvista osoite linkistä. Jos sinulla on jo tili tällä osoitteella, kirjaudu sisään.',
        )
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl() })
      if (error) setError(translateAuthError(error.message))
      // Sama ilmoitus, oli tiliä tai ei
      else setInfo('Jos osoitteella on tili, saat sähköpostiin linkin, josta voit asettaa uuden salasanan.')
    }
    setBusy(false)
  }

  const isLogin = mode === 'login'
  const isReset = mode === 'reset'

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>{titles[mode]}</h1>
        <p className="muted">
          {isReset
            ? 'Kirjoita tilisi sähköposti, niin lähetämme linkin uuden salasanan asettamiseen.'
            : 'Ostostenseuranta – kuitit, menot ja säästöt.'}
        </p>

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

        {!isReset && (
          <label className="field">
            <span>Salasana</span>
            <input
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              // Kirjautuessa ei rajoiteta, koska vanhat lyhyemmät salasanat toimivat edelleen
              minLength={isLogin ? undefined : MIN_PASSWORD_LENGTH}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}

        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {info && <p className="alert alert-info" role="status">{info}</p>}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Hetki…' : submitLabels[mode]}
        </button>

        {isLogin && (
          <button type="button" className="btn btn-link" onClick={() => changeMode('reset')}>
            Unohditko salasanasi?
          </button>
        )}
        <button type="button" className="btn btn-link" onClick={() => changeMode(isLogin ? 'signup' : 'login')}>
          {isLogin ? 'Eikö sinulla ole tiliä? Luo tili' : isReset ? 'Takaisin kirjautumiseen' : 'Onko sinulla jo tili? Kirjaudu'}
        </button>
      </form>
    </div>
  )
}
