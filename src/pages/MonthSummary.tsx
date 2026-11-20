import { Link, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import CategoryBars from '../components/CategoryBars'
import MonthChart from '../components/MonthChart'
import { formatDate, formatEur } from '../lib/format'
import { savedOf } from '../lib/receipts'
import {
  categoryBreakdown,
  currentMonthKey,
  lastMonths,
  monthInessive,
  monthLabel,
  monthSeries,
  monthTitle,
  percentChange,
  receiptsInMonth,
  savingsRate,
  shiftMonth,
  totalsOf,
} from '../lib/stats'
import { useShoppingData } from '../lib/useShoppingData'
import { useBudget } from '../lib/useBudget'
import BudgetCard from '../components/BudgetCard'

const isMonthKey = (v: string | null): v is string => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)

export default function MonthSummary() {
  const { receipts, categories, error } = useShoppingData()
  const budget = useBudget()
  const [params, setParams] = useSearchParams()
  const now = currentMonthKey()
  const kk = params.get('kk')
  const month = isMonthKey(kk) ? kk : now
  const setMonth = (key: string) => setParams({ kk: key }, { replace: true })

  const header = (
    <div className="month-switch">
      <button
        type="button"
        className="icon-btn"
        aria-label="Edellinen kuukausi"
        onClick={() => setMonth(shiftMonth(month, -1))}
      >
        <ChevronLeft size={20} />
      </button>
      <span className="month-switch-label">{monthTitle(month)}</span>
      <button
        type="button"
        className="icon-btn"
        aria-label="Seuraava kuukausi"
        disabled={month >= now}
        onClick={() => setMonth(shiftMonth(month, 1))}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  )

  if (error || !receipts) {
    return (
      <section>
        <h1>Kuukausiyhteenveto</h1>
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

  const inMonth = receiptsInMonth(receipts, month)
  const t = totalsOf(inMonth)
  const prev = shiftMonth(month, -1)
  const before = totalsOf(receiptsInMonth(receipts, prev))
  const change = percentChange(t.spent, before.spent)
  // Kaavio: 12 kk päättyen nykyiseen kuukauteen, tai valittuun jos se on vanhempi
  const chartEnd = month < shiftMonth(now, -11) ? shiftMonth(month, 11) : now
  const series = monthSeries(receipts, lastMonths(chartEnd, 12))
  const cats = categoryBreakdown(inMonth, categories)

  return (
    <section>
      <h1>Kuukausiyhteenveto</h1>
      {header}

      <div className="card">
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Menot</div>
            <div className="summary-value">{formatEur(t.spent)}</div>
          </div>
          <div>
            <div className="summary-caption">Säästit alennuksista</div>
            <div className="summary-value saved">{formatEur(t.saved)}</div>
          </div>
          <div>
            <div className="summary-caption">Ostoksia</div>
            <div className="summary-value">{t.count}</div>
          </div>
        </div>
        <p className="summary-notes muted">
          {change === null
            ? `Ei vertailutietoa ${monthInessive(prev)}.`
            : change === 0
              ? `Saman verran kuin ${monthInessive(prev)}.`
              : `${Math.abs(change)} % ${change < 0 ? 'vähemmän' : 'enemmän'} kuin ${monthInessive(prev)} (${formatEur(before.spent)}).`}
          {t.saved > 0 && ` Alennukset pienensivät hintoja ${savingsRate(t)} %.`}
        </p>
      </div>

      <div className="card">
        <div className="card-label">Menot kuukausittain</div>
        <MonthChart points={series} selected={month} onSelect={setMonth} />
        <details className="table-toggle">
          <summary>Näytä taulukkona</summary>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Kuukausi</th>
                <th scope="col">Menot</th>
                <th scope="col">Säästöt</th>
                <th scope="col">Ostoksia</th>
              </tr>
            </thead>
            <tbody>
              {[...series].reverse().map((p) => (
                <tr key={p.key}>
                  <th scope="row">{monthLabel(p.key)}</th>
                  <td>{formatEur(p.spent)}</td>
                  <td>{formatEur(p.saved)}</td>
                  <td>{p.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>

      {budget !== null && <BudgetCard budget={budget} spent={t.spent} month={month} />}

      <div className="home-columns">
        <div className="card">
          <div className="card-label">Tuoteryhmät</div>
          {cats.length === 0 ? (
            <p className="muted">Ei ostoksia tässä kuussa.</p>
          ) : (
            <CategoryBars rows={cats} />
          )}
        </div>

        <div className="card">
          <div className="card-label">Ostokset ({inMonth.length})</div>
          {inMonth.length === 0 ? (
            <p className="muted">Ei ostoksia tässä kuussa.</p>
          ) : (
            <ul className="mini-list">
              {inMonth.map((r) => {
                const single = r.kind === 'single'
                const title = single ? (r.receipt_items[0]?.name ?? 'Ostos') : r.store || 'Kuitti'
                const saved = savedOf(r)
                return (
                  <li key={r.id}>
                    <Link to={`/kuitit/${r.id}`} className="mini-row">
                      <div className="receipt-main">
                        <div className="receipt-store">{title}</div>
                        <div className="muted receipt-meta">
                          {formatDate(r.purchased_on)} · {single ? 'yksittäinen' : 'kuitti'}
                        </div>
                      </div>
                      <div className="receipt-sums">
                        <div className="receipt-total">{formatEur(Number(r.total))}</div>
                        {saved > 0 && <div className="saved receipt-saved">−{formatEur(saved)}</div>}
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
