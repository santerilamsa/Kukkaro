import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ChevronRight, Plus } from 'lucide-react'
import { formatDate, formatEur } from '../lib/format'
import { fetchReceipts, savedOf, type Receipt, type ReceiptKind } from '../lib/receipts'

const tabs: { kind: ReceiptKind; label: string; param: string }[] = [
  { kind: 'receipt', label: 'Kuitit', param: 'kuitit' },
  { kind: 'single', label: 'Yksittäiset', param: 'yksittaiset' },
]

export default function Receipts() {
  const location = useLocation()
  const message = (location.state as { message?: string } | null)?.message
  const [params, setParams] = useSearchParams()
  const [receipts, setReceipts] = useState<Receipt[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Valittu välilehti pysyy osoitteessa (?nayta=yksittaiset), jolloin takaisin-nappi toimii
  const active = tabs.find((t) => t.param === params.get('nayta')) ?? tabs[0]

  useEffect(() => {
    fetchReceipts()
      .then(setReceipts)
      .catch((e: Error) => setError(e.message))
  }, [])

  const shown = receipts?.filter((r) => r.kind === active.kind) ?? []
  const count = (kind: ReceiptKind) => receipts?.filter((r) => r.kind === kind).length ?? 0
  const isSingle = active.kind === 'single'
  const addLink = isSingle ? '/lisaa-yksi' : '/lisaa'

  return (
    <section>
      <div className="page-head">
        <h1>Kaikki ostokset</h1>
        <Link to={addLink} className="btn btn-primary">
          <Plus size={18} /> {isSingle ? 'Lisää ostos' : 'Lisää kuitti'}
        </Link>
      </div>

      <div className="tabs" role="tablist" aria-label="Ostosten tyyppi">
        {tabs.map((t) => (
          <button
            key={t.kind}
            type="button"
            role="tab"
            aria-selected={t.kind === active.kind}
            className={`tab ${t.kind === active.kind ? 'is-active' : ''}`}
            onClick={() => setParams({ nayta: t.param }, { replace: true })}
          >
            {t.label}
            {receipts && <span className="tab-count">{count(t.kind)}</span>}
          </button>
        ))}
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

      {receipts && shown.length === 0 && (
        <div className="card empty">
          <p>{isSingle ? 'Ei vielä yksittäisiä ostoksia.' : 'Ei vielä kuitteja.'}</p>
          <Link to={addLink} className="btn-link">
            {isSingle ? 'Lisää ensimmäinen ostos' : 'Lisää ensimmäinen kuitti'}
          </Link>
        </div>
      )}

      {shown.length > 0 && (
        <ul className="receipt-list">
          {shown.map((r) => {
            const saved = savedOf(r)
            const items = r.receipt_items.length
            // Yksittäinen ostos näytetään tuotteen nimellä, kuitti kaupan nimellä
            const title = isSingle
              ? (r.receipt_items[0]?.name ?? 'Nimetön ostos')
              : r.store || 'Nimetön kauppa'
            const meta = [
              formatDate(r.purchased_on),
              isSingle ? r.store : `${items} ${items === 1 ? 'tuote' : 'tuotetta'}`,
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
