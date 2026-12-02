import { useState } from 'react'
import { formatEur } from '../lib/format'
import { monthLabel, monthShortLabel, type MonthKey, type MonthPoint } from '../lib/stats'

type Props = {
  points: MonthPoint[]
  selected: MonthKey
  /** Klikkaus valitsee kuukauden; ilman tätä palkit vain näyttävät luvut */
  onSelect?: (key: MonthKey) => void
  /** Kumpaa arvoa palkit kuvaavat */
  metric?: 'spent' | 'saved'
}

/**
 * Pystypalkit kuukausittain. Valittu kuukausi korostettu, muut himmeämpiä.
 * Hover/fokus näyttää tarkat luvut, klikkaus valitsee kuukauden.
 */
export default function MonthChart({ points, selected, onSelect, metric = 'spent' }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const value = (p: MonthPoint) => (metric === 'spent' ? p.spent : p.saved)
  const max = Math.max(...points.map(value), 0)
  const active = hover ?? points.findIndex((p) => p.key === selected)
  const tip = active >= 0 ? points[active] : null
  const metricName = metric === 'spent' ? 'menot' : 'säästöt'

  // Pelkistä nollista ei piirry palkkeja: tyhjän alueen sijaan lyhyt selitys
  if (max === 0) {
    return <p className="muted">Ei {metric === 'spent' ? 'menoja' : 'säästöjä'} viimeisen 12 kuukauden ajalta.</p>
  }

  return (
    <div className="month-chart">
      <div className="month-chart-tip" aria-live="polite">
        {tip && (
          <>
            <strong>{monthLabel(tip.key)}</strong>
            <span>menot {formatEur(tip.spent)}</span>
            <span className="saved">säästit {formatEur(tip.saved)}</span>
          </>
        )}
      </div>

      <div className="month-chart-plot" onMouseLeave={() => setHover(null)}>
        {points.map((p, i) => {
          const h = max > 0 ? (value(p) / max) * 100 : 0
          const isSelected = p.key === selected
          const classes = ['month-bar', isSelected && 'is-selected', hover === i && 'is-hover', !onSelect && 'is-static']
          return (
            <button
              key={p.key}
              type="button"
              className={classes.filter(Boolean).join(' ')}
              aria-label={`${monthLabel(p.key)}: ${metricName} ${formatEur(value(p))}`}
              aria-pressed={onSelect ? isSelected : undefined}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect?.(p.key)}
            >
              <span className="month-bar-area">
                <span className="month-bar-fill" style={{ height: `${h}%` }} />
              </span>
              <span className="month-bar-label">{monthShortLabel(p.key)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
