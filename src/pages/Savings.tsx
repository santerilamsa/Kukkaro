import { Link } from 'react-router'
import CategoryBars from '../components/CategoryBars'
import MonthChart from '../components/MonthChart'
import PeriodTabs from '../components/PeriodTabs'
import { usePeriod } from '../lib/usePeriod'
import { formatDate, formatEur } from '../lib/format'
import {
  categoryBreakdown,
  currentMonthKey,
  discountedCount,
  lastMonths,
  monthSeries,
  periodPhrase,
  receiptsInPeriod,
  savingsRate,
  topDiscounts,
  totalsOf,
} from '../lib/stats'
import { useShoppingData } from '../lib/useShoppingData'

export default function Savings() {
  const { receipts, categories, error } = useShoppingData()
  const [period, setPeriod] = usePeriod()
  const now = currentMonthKey()

  if (error || !receipts) {
    return (
      <section>
        <h1>Säästöt</h1>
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
  const discounted = discountedCount(inPeriod)
  const cats = categoryBreakdown(inPeriod, categories)
    .filter((c) => c.saved > 0)
    .sort((a, b) => b.saved - a.saved)
  const top = topDiscounts(inPeriod, 10)
  const series = monthSeries(receipts, lastMonths(now, 12))

  return (
    <section>
      <h1>Säästöt</h1>
      <PeriodTabs value={period} onChange={setPeriod} />

      <div className="card">
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Säästit {periodPhrase(period, now)}</div>
            <div className="summary-value saved">{formatEur(t.saved)}</div>
          </div>
          <div>
            <div className="summary-caption">Tuotteita alennuksessa</div>
            <div className="summary-value">{discounted}</div>
          </div>
        </div>
        <p className="summary-notes muted">
          {t.saved > 0
            ? `Ilman alennuksia olisit maksanut ${formatEur(t.spent + t.saved)}, nyt maksoit ${formatEur(t.spent)}. Alennukset pienensivät hintoja ${savingsRate(t)} %.`
            : 'Ei vielä alennuksia tällä aikavälillä. Kirjaa alennus ostoksen kohdalle (esim. 30 % tai 1,50).'}
        </p>
      </div>

      <div className="card">
        <div className="card-label">Säästöt kuukausittain</div>
        <MonthChart points={series} selected={now} metric="saved" />
        <div className="chart-axis-space" />
      </div>

      <div className="home-columns">
        <div className="card">
          <div className="card-label">Mistä säästit</div>
          {cats.length === 0 ? (
            <p className="muted">Ei säästöjä tällä aikavälillä.</p>
          ) : (
            <CategoryBars rows={cats} metric="saved" />
          )}
        </div>

        <div className="card">
          <div className="card-label">Suurimmat alennukset</div>
          {top.length === 0 ? (
            <p className="muted">Ei alennuksia tällä aikavälillä.</p>
          ) : (
            <ul className="mini-list">
              {top.map((i, idx) => (
                <li key={`${i.receiptId}-${idx}`}>
                  <Link to={`/kuitit/${i.receiptId}`} className="mini-row">
                    <div className="receipt-main">
                      <div className="receipt-store">{i.name}</div>
                      <div className="muted receipt-meta">
                        {[formatDate(i.date), i.store].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div className="receipt-sums">
                      <div className="saved receipt-total">−{formatEur(i.discount)}</div>
                      {i.percent !== null && <div className="muted receipt-saved">−{i.percent} %</div>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
