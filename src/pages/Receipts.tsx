import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ChevronRight, Plus } from 'lucide-react'
import { formatDate, formatEur } from '../lib/format'
import { fetchReceipts, savedOf, type Receipt } from '../lib/receipts'

export default function Receipts() {
  const location = useLocation()
  const message = (location.state as { message?: string } | null)?.message
  const [receipts, setReceipts] = useState<Receipt[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchReceipts()
      .then(setReceipts)
      .catch((e: Error) => setError(e.message))
  }, [])

  return (
    <section>
      <div className="page-head">
        <h1>Kaikki ostokset</h1>
        <Link to="/lisaa" className="btn btn-primary">
          <Plus size={18} /> Lisää kuitti
        </Link>
      </div>

      {message && (
        <p className="alert alert-info" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="alert alert-error" role="alert">
          Ostosten haku epäonnistui: {error}
        </p>
      )}

      {receipts === null && !error && <p className="muted">Ladataan…</p>}

      {receipts?.length === 0 && (
        <div className="card empty">
          <p>Ei vielä ostoksia.</p>
          <Link to="/lisaa" className="btn-link">
            Lisää ensimmäinen kuitti
          </Link>
        </div>
      )}

      {receipts && receipts.length > 0 && (
        <ul className="receipt-list">
          {receipts.map((r) => {
            const saved = savedOf(r)
            const count = r.receipt_items.length
            // Yksittäinen ostos näytetään tuotteen nimellä, kuitti kaupan nimellä
            const single = count === 1
            const title = single ? r.receipt_items[0].name : r.store || 'Nimetön kauppa'
            const meta = [
              formatDate(r.purchased_on),
              single ? r.store : `${count} tuotetta`,
            ].filter(Boolean)
            return (
              <li key={r.id}>
                <Link to={`/kuitit/${r.id}`} className="receipt-row">
                  <div className="receipt-main">
                    <div className="receipt-store">{title}</div>
                    <div className="muted receipt-meta">{meta.join(' · ')}</div>
                  </div>
                  <div className="receipt-sums">
                    <div className="receipt-total">{formatEur(Number(r.total))}</div>
                    {saved > 0 && <div className="saved receipt-saved">−{formatEur(saved)}</div>}
                  </div>
                  <ChevronRight size={18} className="muted" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
