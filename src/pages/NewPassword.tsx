import { useState, type FormEvent } from 'react'
import { signOut, useAuth } from '../auth/useAuth'
import { translateAuthError } from '../lib/authErrors'
import { MIN_PASSWORD_LENGTH } from '../lib/password'
import { supabase } from '../lib/supabase'

/** Näytetään, kun käyttäjä avaa salasanan palautuslinkin */
export default function NewPassword() {
  const { endRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    if (password !== again) return setError('Salasanat eivät täsmää.')
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setError(translateAuthError(error.message))
    else setDone(true)
    setBusy(false)
  }

  if (done) {
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <h1>Salasana vaihdettu</h1>
          <p className="alert alert-info" role="status">
            Voit jatkossa kirjautua uudella salasanalla.
          </p>
          <button type="button" className="btn btn-primary" onClick={endRecovery}>
            Jatka sovellukseen
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>Uusi salasana</h1>
        <p className="muted">Valitse tilillesi uusi salasana.</p>

        <label className="field">
          <span>Uusi salasana</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Uusi salasana uudelleen</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={again}
            onChange={(e) => setAgain(e.target.value)}
          />
        </label>

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Hetki…' : 'Vaihda salasana'}
        </button>
        <button type="button" className="btn btn-link" onClick={signOut}>
          Peruuta
        </button>
      </form>
    </div>
  )
}
