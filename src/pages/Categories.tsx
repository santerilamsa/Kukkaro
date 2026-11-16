import { Link } from 'react-router'
import { ChevronDown } from 'lucide-react'
import PeriodTabs from '../components/PeriodTabs'
import { formatDate, formatEur } from '../lib/format'
import {
  categoryBreakdown,
  currentMonthKey,
  flattenItems,
  periodPhrase,
  receiptsInPeriod,
  totalsOf,
} from '../lib/stats'
import { usePeriod } from '../lib/usePeriod'
import { useShoppingData } from '../lib/useShoppingData'

export default function Categories() {
  const { receipts, categories, error } = useShoppingData()
  const [period, setPeriod] = usePeriod()
  const now = currentMonthKey()

  if (error || !receipts) {
    return (
      <section>
        <h1>Tuoteryhmät</h1>
        {error ? (
          <p className="alert alert-error" role="alert">
            Tietojen haku epäonnistui: {error}
          </p>
        ) : (
          <p className="muted">Ladataan…</p>
        )}
      </section>
    )
  }

  const inPeriod = receiptsInPeriod(receipts, period, now)
  const t = totalsOf(inPeriod)
  const rows = categoryBreakdown(inPeriod, categories)
  const items = flattenItems(inPeriod)
  const max = Math.max(...rows.map((r) => r.spent), 0)
  const knownIds = new Set(categories.map((c) => c.id))

  return (
    <section>
      <h1>Tuoteryhmät</h1>
      <PeriodTabs value={period} onChange={setPeriod} />

      <p className="muted">
        Menot {periodPhrase(period, now)} yhteensä <strong className="text-strong">{formatEur(t.spent)}</strong>
        {t.saved > 0 && <>, säästöt <strong className="saved">{formatEur(t.saved)}</strong></>}. Avaa
        tuoteryhmä nähdäksesi sen tuotteet.
      </p>

      {rows.length === 0 ? (
        <div className="card empty">
          <p>Ei ostoksia tällä aikavälillä.</p>
        </div>
      ) : (
        <div className="cat-groups">
          {rows.map((row) => {
            const share = t.spent > 0 ? Math.round((row.spent / t.spent) * 100) : 0
            const own = items
              .filter((i) => (row.id ? i.categoryId === row.id : !i.categoryId || !knownIds.has(i.categoryId)))
              .sort((a, b) => b.price - a.price)
            return (
              <details key={row.id ?? 'none'} className="card cat-group">
                <summary>
                  <div className="cat-group-head">
                    <span className="cat-bar-name">{row.name}</span>
                    <span className="cat-bar-value">
                      {formatEur(row.spent)} <span className="muted">· {share} %</span>
                    </span>
                    <ChevronDown size={18} className="cat-group-chevron muted" />
                  </div>
                  <div className="cat-bar-track" aria-hidden="true">
                    <div className="cat-bar-fill" style={{ width: `${max > 0 ? (row.spent / max) * 100 : 0}%` }} />
                  </div>
                  <div className="cat-bar-saved">
                    {row.items} {row.items === 1 ? 'tuote' : 'tuotetta'}
                    {row.saved > 0 && <> · säästit {formatEur(row.saved)}</>}
                  </div>
                </summary>

                <ul className="mini-list">
                  {own.map((i, idx) => (
                    <li key={`${i.receiptId}-${idx}`}>
                      <Link to={`/kuitit/${i.receiptId}`} className="mini-row">
                        <div className="receipt-main">
                          <div className="receipt-store">{i.name}</div>
                          <div className="muted receipt-meta">
                            {[formatDate(i.date), i.store].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <div className="receipt-sums">
                          <div className="receipt-total">{formatEur(i.price)}</div>
                          {i.discount > 0 && <div className="saved receipt-saved">−{formatEur(i.discount)}</div>}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )
          })}
        </div>
      )}
    </section>
  )
}
