import { Link } from 'react-router'
import { ChevronRight, Store } from 'lucide-react'
import { formatDate, formatEur } from '../lib/format'
import { storeSummaries } from '../lib/stats'
import { useShoppingData } from '../lib/useShoppingData'

export default function Stores() {
  const { receipts, error } = useShoppingData()

  if (error || !receipts) {
    return (
      <section>
        <h1>Kaupat</h1>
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

  const stores = storeSummaries(receipts)
  const withoutStore = receipts.filter((r) => !r.store?.trim()).length

  return (
    <section>
      <h1>Kaupat</h1>
      <p className="muted">Kaupat, joissa olet asioinut. Eniten rahaa käyttänyt ensin.</p>

      {stores.length === 0 ? (
        <div className="card empty">
          <p>Ei vielä kauppoja. Kirjoita kaupan nimi kuittiin, niin se näkyy täällä.</p>
        </div>
      ) : (
        <ul className="receipt-list">
          {stores.map((s) => (
            <li key={s.key}>
              <Link to={`/kaupat/${encodeURIComponent(s.key)}`} className="receipt-row">
                <span className="store-icon" aria-hidden="true">
                  <Store size={18} />
                </span>
                <div className="receipt-main">
                  <div className="receipt-store">{s.name}</div>
                  <div className="muted receipt-meta">
                    {s.count} {s.count === 1 ? 'käynti' : 'käyntiä'} · viimeksi {formatDate(s.lastVisit)}
                  </div>
                </div>
                <div className="receipt-sums">
                  <div className="receipt-total">{formatEur(s.spent)}</div>
                  {s.saved > 0 && <div className="saved receipt-saved">−{formatEur(s.saved)}</div>}
                </div>
                <ChevronRight size={18} className="muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {withoutStore > 0 && (
        <p className="muted hint">
          {withoutStore} ostoksella ei ole kauppaa, joten
          {withoutStore === 1 ? ' se ei näy' : ' ne eivät näy'} tässä.
        </p>
      )}
    </section>
  )
}
