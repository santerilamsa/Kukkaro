import { useState } from 'react'
import { formatEur } from '../lib/format'
import { monthLabel, monthShortLabel, type MonthKey, type MonthPoint } from '../lib/stats'

type Props = {
  points: MonthPoint[]
  selected: MonthKey
  onSelect: (key: MonthKey) => void
}

/**
 * Pystypalkit: menot kuukausittain. Valittu kuukausi korostettu, muut himmeämpiä.
 * Hover/fokus näyttää tarkat luvut, klikkaus valitsee kuukauden.
 */
export default function MonthChart({ points, selected, onSelect }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...points.map((p) => p.spent), 0)
  const active = hover ?? points.findIndex((p) => p.key === selected)
  const tip = active >= 0 ? points[active] : null

  return (
    <div className="month-chart">
      <div className="month-chart-tip" aria-live="polite">
        {tip && (
          <>
            <strong>{monthLabel(tip.key)}</strong>
            <span>{formatEur(tip.spent)}</span>
            {tip.saved > 0 && <span className="saved">säästit {formatEur(tip.saved)}</span>}
          </>
        )}
      </div>

      <div className="month-chart-plot" onMouseLeave={() => setHover(null)}>
        {points.map((p, i) => {
          const h = max > 0 ? (p.spent / max) * 100 : 0
          const isSelected = p.key === selected
          return (
            <button
              key={p.key}
              type="button"
              className={`month-bar ${isSelected ? 'is-selected' : ''} ${hover === i ? 'is-hover' : ''}`}
              aria-label={`${monthLabel(p.key)}: ${formatEur(p.spent)}`}
              aria-pressed={isSelected}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect(p.key)}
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
