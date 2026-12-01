import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { signOut, useAuth } from '../auth/useAuth'
import BudgetSettings from '../components/BudgetSettings'
import ExportSettings from '../components/ExportSettings'
import { useTheme, type ThemePref } from '../lib/theme'

const themes: { id: ThemePref; label: string; icon: LucideIcon }[] = [
  { id: 'dark', label: 'Tumma', icon: Moon },
  { id: 'light', label: 'Vaalea', icon: Sun },
  { id: 'system', label: 'Laitteen mukaan', icon: Monitor },
]

export default function Settings() {
  const { session } = useAuth()
  const [theme, setTheme] = useTheme()

  return (
    <section>
      <h1>Asetukset</h1>

      <div className="card">
        <div className="card-label">Teema</div>
        <div className="tabs theme-tabs" role="radiogroup" aria-label="Teema">
          {themes.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={theme === id}
              className={`tab ${theme === id ? 'is-active' : ''}`}
              onClick={() => setTheme(id)}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <p className="muted hint">
          {theme === 'system'
            ? 'Vaihtuu automaattisesti puhelimen tai koneen tumman tilan mukaan.'
            : 'Valinta tallentuu tälle laitteelle.'}
        </p>
      </div>

      <BudgetSettings />

      <ExportSettings />

      <div className="card">
        <div className="card-label">Tili</div>
        <p>
          <strong>{session?.user.email}</strong>
        </p>
        <button type="button" className="btn" onClick={signOut}>
          Kirjaudu ulos
        </button>
      </div>
      <p className="muted">Tuoteryhmien muokkaus tulee tähän myöhemmin.</p>
    </section>
  )
}
