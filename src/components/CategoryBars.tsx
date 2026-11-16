import { formatEur } from '../lib/format'
import type { CategoryRow } from '../lib/stats'

type Props = {
  rows: CategoryRow[]
  /** Kumpaa arvoa palkit kuvaavat: menoja vai säästöjä */
  metric?: 'spent' | 'saved'
  /** Näytä säästöt jokaisen rivin alla (vain menoille) */
  showSaved?: boolean
  /** Kokonaissumma osuuksia varten, jos rows on vain osa ryhmistä (esim. top 6) */
  total?: number
}

/** Vaakapalkit tuoteryhmittäin. Arvo ja nimi aina tekstinä, palkki vain tukena. */
export default function CategoryBars({ rows, metric = 'spent', showSaved = true, total: totalProp }: Props) {
  const value = (r: CategoryRow) => (metric === 'spent' ? r.spent : r.saved)
  const max = Math.max(...rows.map(value), 0)
  const total = totalProp ?? rows.reduce((s, r) => s + value(r), 0)
  const of = metric === 'spent' ? 'menoista' : 'säästöistä'

  return (
    <ul className="cat-bars">
      {rows.map((r) => {
        const v = value(r)
        const share = total > 0 ? Math.round((v / total) * 100) : 0
        return (
          <li key={r.id ?? 'none'} className="cat-bar">
            <div className="cat-bar-text">
              <span className="cat-bar-name">{r.name}</span>
              <span className="cat-bar-value">
                {formatEur(v)} <span className="muted">· {share} %</span>
              </span>
            </div>
            <div
              className="cat-bar-track"
              role="img"
              aria-label={`${r.name}: ${formatEur(v)}, ${share} % ${of}`}
              title={`${r.name}: menot ${formatEur(r.spent)}, säästöt ${formatEur(r.saved)}`}
            >
              <div className="cat-bar-fill" style={{ width: `${max > 0 ? (v / max) * 100 : 0}%` }} />
            </div>
            {metric === 'spent' && showSaved && r.saved > 0 && (
              <div className="cat-bar-saved">Säästit {formatEur(r.saved)}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
