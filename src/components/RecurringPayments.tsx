import type { SavedTransaction, SpendingCategory } from '../lib/bank/bankData'
import { findRecurring, monthlyTotal } from '../lib/bank/recurring'
import { formatDate, formatEur } from '../lib/format'

type Props = { transactions: SavedTransaction[]; categories: SpendingCategory[] }

/** Tilaukset ja muut kuukausittain toistuvat maksut kaikilta tuoduilta tiliotteilta */
export default function RecurringPayments({ transactions, categories }: Props) {
  const found = findRecurring(transactions, categories)
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const total = monthlyTotal(found)

  return (
    <div className="card">
      <div className="card-label">Toistuvat maksut</div>
      {found.length === 0 ? (
        <p className="muted">
          Toistuvia maksuja ei vielä löytynyt. Tunnistus tarvitsee saman veloituksen noin kolmelta peräkkäiseltä
          kuukaudelta, joten tuo myös aiempien kuukausien tiliotteet.
        </p>
      ) : (
        <>
          <p>
            Voimassa olevat yhteensä <strong className="text-strong">{formatEur(total)}</strong> kuukaudessa, noin{' '}
            {formatEur(total * 12)} vuodessa.
          </p>
          <ul className="mini-list">
            {found.map((r) => (
              <li key={`${r.counterparty}-${r.firstDate}-${r.amount}`} className="bank-tx">
                <div className="receipt-main">
                  <div className="receipt-store">{r.counterparty}</div>
                  <div className="muted receipt-meta">
                    {[
                      (r.categoryId && names.get(r.categoryId)) || 'Luokittelematta',
                      `${r.count} veloitusta`,
                      `viimeisin ${formatDate(r.lastDate)}`,
                    ].join(' · ')}
                  </div>
                  {r.previousAmount !== null && (
                    <div className="receipt-meta saved">Hinta muuttui: ennen {formatEur(r.previousAmount)}</div>
                  )}
                  {!r.active && <div className="receipt-meta muted">Ei uusia veloituksia, ehkä päättynyt</div>}
                </div>
                <div className={`receipt-total ${r.active ? '' : 'muted'}`}>{formatEur(r.amount)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
