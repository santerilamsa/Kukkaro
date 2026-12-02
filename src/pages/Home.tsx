import { Link } from 'react-router'
import { ArrowDownRight, ArrowUpRight, ChevronRight, CirclePlus, ScanLine } from 'lucide-react'
import CategoryBars from '../components/CategoryBars'
import ShelfPrice from '../components/ShelfPrice'
import { formatDate, formatEur } from '../lib/format'
import { savedOf } from '../lib/receipts'
import {
  categoryBreakdown,
  currentMonthKey,
  monthInessive,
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

export default function Home() {
  const { receipts, categories, error } = useShoppingData()
  const budget = useBudget()
  const month = currentMonthKey()
  const prev = shiftMonth(month, -1)

  if (error) {
    return (
      <section>
        <h1>Etusivu</h1>
        <p className="alert alert-error" role="alert">
          Tietojen haku epäonnistui: {error}
        </p>
      </section>
    )
  }
  if (!receipts) {
    return (
      <section>
        <h1>Etusivu</h1>
        <p className="muted">Ladataan…</p>
      </section>
    )
  }

  const thisMonth = receiptsInMonth(receipts, month)
  const t = totalsOf(thisMonth)
  const before = totalsOf(receiptsInMonth(receipts, prev))
  const change = percentChange(t.spent, before.spent)
  const cats = categoryBreakdown(thisMonth, categories)
  const recent = receipts.slice(0, 5)

  return (
    <section className="home">
      <h1>Etusivu</h1>

      <div className="quick-actions">
        <Link to="/lisaa" className="btn btn-primary">
          <ScanLine size={18} /> Lisää kuitti
        </Link>
        <Link to="/lisaa-yksi" className="btn">
          <CirclePlus size={18} /> Yksittäinen ostos
        </Link>
      </div>

      <div className="card month-summary">
        <h2 className="home-heading">{monthTitle(month)}</h2>
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Menot</div>
            <div className="summary-value shelf-price">
              <ShelfPrice value={t.spent} />
            </div>
          </div>
          {t.saved > 0 && (
            <div className="sticker">
              <div className="summary-caption">Säästit alennuksista</div>
              <div className="summary-value">{formatEur(t.saved)}</div>
              {savingsRate(t) > 0 && <div className="sticker-rate">−{savingsRate(t)} % hinnoista</div>}
            </div>
          )}
        </div>
        <p className="summary-notes muted">
          {t.count} {t.count === 1 ? 'ostos' : 'ostosta'}
          {t.saved === 0 && ', ei vielä alennuksia'}
        </p>
        {change !== null && (
          <p className={`summary-change ${change <= 0 ? 'is-down' : 'is-up'}`}>
            {change <= 0 ? <ArrowDownRight size={16} /> : <ArrowUpRight size={16} />}
            {change === 0
              ? `Saman verran kuin ${monthInessive(prev)}`
              : `${Math.abs(change)} % ${change < 0 ? 'vähemmän' : 'enemmän'} kuin ${monthInessive(prev)} (${formatEur(before.spent)})`}
          </p>
        )}
        <Link to="/kuukaudet" className="card-link">
          Kuukausiyhteenveto <ChevronRight size={16} />
        </Link>
      </div>

      {budget !== null && <BudgetCard budget={budget} spent={t.spent} month={month} />}

      <div className="home-columns">
        <div className="card">
          <div className="card-head">
            <h2 className="home-heading">Mihin rahat menivät</h2>
            <Link to="/tuoteryhmat" className="card-link">
              Tuoteryhmät <ChevronRight size={16} />
            </Link>
          </div>
          {cats.length === 0 ? (
            <p className="muted">Ei vielä ostoksia tässä kuussa.</p>
          ) : (
            <>
              <CategoryBars rows={cats.slice(0, 6)} total={t.spent} />
              {cats.length > 6 && (
                <p className="muted hint">
                  + {cats.length - 6} {cats.length - 6 === 1 ? 'muu ryhmä' : 'muuta ryhmää'}
                </p>
              )}
            </>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2 className="home-heading">Viimeisimmät ostokset</h2>
            <Link to="/kuitit" className="card-link">
              Kaikki <ChevronRight size={16} />
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="muted">
              Ei vielä ostoksia. <Link to="/lisaa" className="btn-link">Lisää ensimmäinen kuitti</Link>
            </p>
          ) : (
            <ul className="mini-list">
              {recent.map((r) => {
                const single = r.kind === 'single'
                const title = single ? (r.receipt_items[0]?.name ?? 'Ostos') : r.store || 'Kuitti'
                const saved = savedOf(r)
                return (
                  <li key={r.id}>
                    <Link to={`/kuitit/${r.id}`} className="mini-row">
                      <div className="receipt-main">
                        <div className="receipt-store">{title}</div>
                        <div className="muted receipt-meta">
                          {formatDate(r.purchased_on)}, {single ? 'yksittäinen' : 'kuitti'}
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
