import type { Payee } from '../lib/bank/monthView'
import { formatDate, formatEur } from '../lib/format'

/** Kategorian kaupat ja saajat, suurin ensin, ja niiden alla yksittäiset tapahtumat */
export default function PayeeList({ payees }: { payees: Payee[] }) {
  return (
    <ul className="payee-list">
      {payees.map((p) => (
        <li key={p.name}>
          <div className="payee-head">
            <span className="payee-name">
              {p.name}
              {p.transactions.length > 1 && <span className="muted"> · {p.transactions.length} kertaa</span>}
            </span>
            <span className="payee-sum">{formatEur(p.spent)}</span>
          </div>
          <ul className="payee-dates muted">
            {p.transactions.map((t) => (
              <li key={t.id}>
                <span>{[formatDate(t.paidOn), t.message].filter(Boolean).join(' · ')}</span>
                {/* Yhden tapahtuman summa näkyy jo otsikkorivillä */}
                {p.transactions.length > 1 && (
                  <span className="payee-sum">{t.amount > 0 ? `hyvitys ${formatEur(t.amount)}` : formatEur(-t.amount)}</span>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
