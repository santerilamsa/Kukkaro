import { Link } from 'react-router'
import { ArrowDownRight, ArrowUpRight, ChevronRight, CirclePlus, ScanLine } from 'lucide-react'
import CategoryBars from '../components/CategoryBars'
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
    <section>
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
        <div className="card-label">{monthTitle(month)}</div>
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Menot</div>
            <div className="summary-value">{formatEur(t.spent)}</div>
          </div>
          <div>
            <div className="summary-caption">Säästit alennuksista</div>
            <div className="summary-value saved">{formatEur(t.saved)}</div>
          </div>
        </div>
        <p className="summary-notes muted">
          {t.count} {t.count === 1 ? 'ostos' : 'ostosta'}
          {t.saved > 0 && <> · alennukset pienensivät hintoja {savingsRate(t)} %</>}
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
            <div className="card-label">Mihin rahat menivät</div>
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
            <div className="card-label">Viimeisimmät ostokset</div>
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
