import { useEffect, useRef, useState } from 'react'
import { formatDate, formatEur } from '../lib/format'
import type { PricePoint } from '../lib/stats'

const HEIGHT = 200
const PAD = { top: 12, right: 16, bottom: 28, left: 52 }

/** Tasaiset y-akselin rajat hinnoille, ettei viiva liimaudu reunoihin */
function yDomain(points: PricePoint[]): [number, number] {
  const prices = points.map((p) => p.price)
  let lo = Math.min(...prices)
  let hi = Math.max(...prices)
  if (hi - lo < 0.5) {
    lo -= 0.5
    hi += 0.5
  }
  const pad = (hi - lo) * 0.15
  return [Math.max(0, Math.floor((lo - pad) * 2) / 2), Math.ceil((hi + pad) * 2) / 2]
}

const dayNumber = (iso: string) => new Date(`${iso}T00:00:00`).getTime() / 86_400_000

/**
 * Tuotteen maksettu hinta ajan yli. Viiva + pisteet; alennuksessa ostetut
 * pisteet ontoilla renkailla (muoto, ei pelkkä väri). Hover näyttää tiedot.
 */
export default function PriceChart({ points }: { points: PricePoint[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const [y0, y1] = yDomain(points)
  const innerW = width - PAD.left - PAD.right
  const innerH = HEIGHT - PAD.top - PAD.bottom
  const d0 = dayNumber(points[0].date)
  const d1 = dayNumber(points[points.length - 1].date)
  const x = (p: PricePoint) =>
    PAD.left + (d1 > d0 ? ((dayNumber(p.date) - d0) / (d1 - d0)) * innerW : innerW / 2)
  const y = (v: number) => PAD.top + (1 - (v - y0) / (y1 - y0)) * innerH
  const ticks = [y0, (y0 + y1) / 2, y1]
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.price).toFixed(1)}`).join('')
  const tip = hover !== null ? points[hover] : null
  const hasDiscount = points.some((p) => p.discount > 0)

  return (
    <div className="price-chart" ref={ref}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Hinnan kehitys">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
              {formatEur(t)}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={HEIGHT - 6} className="chart-tick">
          {formatDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text x={width - PAD.right} y={HEIGHT - 6} className="chart-tick" textAnchor="end">
            {formatDate(points[points.length - 1].date)}
          </text>
        )}

        {points.length > 1 && <path d={path} className="price-line" />}

        {points.map((p, i) => (
          <g key={i}>
            <circle
              cx={x(p)}
              cy={y(p.price)}
              r={hover === i ? 6 : 5}
              className={p.discount > 0 ? 'price-dot is-discount' : 'price-dot'}
            />
            {/* Iso, näkymätön osuma-alue hoverille ja kosketukselle */}
            <circle
              cx={x(p)}
              cy={y(p.price)}
              r={16}
              className="chart-hit"
              tabIndex={0}
              aria-label={`${formatDate(p.date)}: ${formatEur(p.price)}${p.discount > 0 ? `, alennuksessa (normaalisti ${formatEur(p.normal)})` : ''}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => setHover(i)}
            />
          </g>
        ))}
      </svg>

      {tip && hover !== null && (
        <div
          className="chart-tooltip"
          style={{
            left: Math.min(Math.max(x(tip), 90), width - 90),
            top: y(tip.price) - 12,
          }}
        >
          <strong>{formatEur(tip.price)}</strong>
          {tip.discount > 0 && (
            <span className="muted">
              {' '}
              (norm. {formatEur(tip.normal)}
              {tip.percent !== null ? `, −${tip.percent} %` : ''})
            </span>
          )}
          <div className="muted">
            {formatDate(tip.date)}
            {tip.store ? ` · ${tip.store}` : ''}
          </div>
        </div>
      )}

      <div className="chart-legend">
        <span>
          <svg width="12" height="12" aria-hidden="true">
            <circle cx="6" cy="6" r="4.5" className="price-dot" />
          </svg>
          Maksettu hinta
        </span>
        {hasDiscount && (
          <span>
            <svg width="12" height="12" aria-hidden="true">
              <circle cx="6" cy="6" r="4" className="price-dot is-discount" />
            </svg>
            Alennuksessa
          </span>
        )}
      </div>
    </div>
  )
}
