import { useEffect, useState, type FormEvent } from 'react'
import { amountToInput, parseAmount } from '../lib/format'
import { fetchMonthlyBudget, saveMonthlyBudget } from '../lib/receipts'

type Status = { kind: 'idle' | 'saved' | 'error'; text?: string }

/** Valinnainen kuukausibudjetti: päälle/pois ja summa. */
export default function BudgetSettings() {
  const [loaded, setLoaded] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    fetchMonthlyBudget()
      .then((b) => {
        setEnabled(b !== null)
        setAmount(b !== null ? amountToInput(b).replace(/,00$/, '') : '')
      })
      // Taulua ei ole vielä luotu tietokantaan
      .catch(() => setUnavailable(true))
      .finally(() => setLoaded(true))
  }, [])

  async function save(nextEnabled: boolean, e?: FormEvent) {
    e?.preventDefault()
    setStatus({ kind: 'idle' })
    const value = nextEnabled ? parseAmount(amount) : null
    if (nextEnabled && (value === null || value <= 0)) {
      setStatus({ kind: 'error', text: 'Kirjoita budjetti euroina, esim. 400.' })
      return
    }
    setBusy(true)
    try {
      await saveMonthlyBudget(value)
      setStatus({ kind: 'saved', text: nextEnabled ? 'Budjetti tallennettu.' : 'Budjetti poistettu käytöstä.' })
    } catch (err) {
      setStatus({ kind: 'error', text: `Tallennus epäonnistui: ${(err as Error).message}` })
    } finally {
      setBusy(false)
    }
  }

  function toggle(next: boolean) {
    setEnabled(next)
    setStatus({ kind: 'idle' })
    // Pois kytkeminen tallennetaan heti; päälle kytkiessä odotetaan summaa
    if (!next) void save(false)
  }

  return (
    <div className="card">
      <div className="card-label">Kuukausibudjetti</div>

      {unavailable ? (
        <p className="muted">
          Budjetti vaatii tietokannan päivityksen. Aja tiedosto
          <code> supabase/migrations/20261120000000_user_settings.sql </code>
          Supabasen SQL Editorissa.
        </p>
      ) : (
        <form onSubmit={(e) => save(true, e)}>
          <label className="switch-row">
            <input
              type="checkbox"
              checked={enabled}
              disabled={!loaded || busy}
              onChange={(e) => toggle(e.target.checked)}
            />
            <span>Käytä kuukausibudjettia</span>
          </label>
          <p className="muted hint">
            Etusivulla näkyy, paljonko rahaa on jäljellä ja riittääkö se kuun loppuun.
          </p>

          {enabled && (
            <div className="budget-input-row">
              <label className="field">
                <span>Budjetti €/kk</span>
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="esim. 400"
                  autoFocus={loaded && amount === ''}
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Tallenna
              </button>
            </div>
          )}
        </form>
      )}

      {status.kind !== 'idle' && (
        <p className={`alert ${status.kind === 'error' ? 'alert-error' : 'alert-info'} budget-status`} role="status">
          {status.text}
        </p>
      )}
    </div>
  )
}
