import { Link } from 'react-router'
import { formatEur, todayIso } from '../lib/format'
import { budgetStatus, type MonthKey } from '../lib/stats'

type Props = {
  budget: number
  spent: number
  month: MonthKey
}

/** Budjetin tilanne: palkki, jäljellä oleva summa ja kuluvalle kuulle päiväraha ja ennuste. */
export default function BudgetCard({ budget, spent, month }: Props) {
  const s = budgetStatus(budget, spent, month, todayIso())
  const over = s.remaining < 0
  const pct = Math.round(s.used * 100)
  const forecastOver = s.forecast !== null && s.forecast > budget

  return (
    <div className={`card budget-card ${over ? 'is-over' : ''}`}>
      <div className="card-head">
        <div className="card-label">Budjetti</div>
        <Link to="/asetukset" className="card-link">
          Muuta
        </Link>
      </div>

      <div className="budget-main">
        <div>
          <div className="summary-caption">{over ? 'Ylitit budjetin' : 'Jäljellä'}</div>
          <div className={`summary-value ${over ? 'budget-over' : ''}`}>{formatEur(Math.abs(s.remaining))}</div>
        </div>
        <div className="budget-of muted">
          {formatEur(spent)} / {formatEur(budget)}
        </div>
      </div>

      <div
        className="budget-track"
        role="progressbar"
        aria-label="Budjetista käytetty"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(pct, 100)}
        aria-valuetext={`${pct} % käytetty`}
      >
        <div className="budget-fill" style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>

      {s.daysLeft !== null && (
        <p className="summary-notes muted">
          {over
            ? `Budjetti on ylittynyt ${formatEur(-s.remaining)}. Kuuta on jäljellä ${s.daysLeft} pv.`
            : `Voit käyttää ${formatEur(s.perDay ?? 0)} päivässä loppukuun (${s.daysLeft} pv).`}
          {s.forecast !== null &&
            ` Nykyisellä tahdilla kuun menot ovat noin ${formatEur(s.forecast)}${forecastOver && !over ? ', eli budjetti ylittyy.' : '.'}`}
        </p>
      )}
      {s.daysLeft === null && (
        <p className="summary-notes muted">
          {over ? 'Budjetti ylittyi tässä kuussa.' : `Budjetista jäi käyttämättä ${pct < 100 ? 100 - pct : 0} %.`}
        </p>
      )}
    </div>
  )
}
