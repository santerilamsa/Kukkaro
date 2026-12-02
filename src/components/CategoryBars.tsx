import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { formatEur } from '../lib/format'
import type { CategoryRow } from '../lib/stats'

type Props<Row extends CategoryRow> = {
  rows: Row[]
  /** Kumpaa arvoa palkit kuvaavat: menoja vai säästöjä */
  metric?: 'spent' | 'saved'
  /** Näytä säästöt jokaisen rivin alla (vain menoille) */
  showSaved?: boolean
  /** Kokonaissumma osuuksia varten, jos rows on vain osa ryhmistä (esim. top 6) */
  total?: number
  /** Jos annettu, rivin voi avata painamalla ja tämä näytetään sen alla */
  details?: (row: Row) => ReactNode
}

/** Vaakapalkit tuoteryhmittäin. Arvo ja nimi aina tekstinä, palkki vain tukena. */
export default function CategoryBars<Row extends CategoryRow>({
  rows,
  metric = 'spent',
  showSaved = true,
  total: totalProp,
  details,
}: Props<Row>) {
  const value = (r: CategoryRow) => (metric === 'spent' ? r.spent : r.saved)
  const max = Math.max(...rows.map(value), 0)
  const total = totalProp ?? rows.reduce((s, r) => s + value(r), 0)
  const of = metric === 'spent' ? 'menoista' : 'säästöistä'

  return (
    <ul className="cat-bars">
      {rows.map((r) => {
        const v = value(r)
        const share = total > 0 ? Math.round((v / total) * 100) : 0
        const bar = (
          <>
            <div className="cat-bar-text">
              <span className="cat-bar-name">
                {r.name}
                {details && <ChevronDown size={16} className="cat-open-chevron muted" aria-hidden="true" />}
              </span>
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
          </>
        )
        return (
          <li key={r.id ?? 'none'} className="cat-bar">
            {details ? (
              <details className="cat-open">
                <summary>{bar}</summary>
                {details(r)}
              </details>
            ) : (
              bar
            )}
          </li>
        )
      })}
    </ul>
  )
}
