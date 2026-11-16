import { formatEur } from '../lib/format'
import type { CategoryRow } from '../lib/stats'

type Props = {
  rows: CategoryRow[]
  /** Näytä säästöt jokaisen rivin perässä */
  showSaved?: boolean
}

/** Vaakapalkit: menot tuoteryhmittäin. Arvo ja nimi aina tekstinä, palkki vain tukena. */
export default function CategoryBars({ rows, showSaved = true }: Props) {
  const max = Math.max(...rows.map((r) => r.spent), 0)
  const total = rows.reduce((s, r) => s + r.spent, 0)

  return (
    <ul className="cat-bars">
      {rows.map((r) => {
        const share = total > 0 ? Math.round((r.spent / total) * 100) : 0
        return (
          <li key={r.id ?? 'none'} className="cat-bar">
            <div className="cat-bar-text">
              <span className="cat-bar-name">{r.name}</span>
              <span className="cat-bar-value">
                {formatEur(r.spent)} <span className="muted">· {share} %</span>
              </span>
            </div>
            <div
              className="cat-bar-track"
              role="img"
              aria-label={`${r.name}: ${formatEur(r.spent)}, ${share} % menoista`}
              title={`${r.name}: ${formatEur(r.spent)}${r.saved > 0 ? `, säästit ${formatEur(r.saved)}` : ''}`}
            >
              <div className="cat-bar-fill" style={{ width: `${max > 0 ? (r.spent / max) * 100 : 0}%` }} />
            </div>
            {showSaved && r.saved > 0 && (
              <div className="cat-bar-saved">Säästit {formatEur(r.saved)}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
