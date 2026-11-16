import { Link } from 'react-router'
import { formatDate, formatEur } from '../lib/format'
import { savedOf, type Receipt } from '../lib/receipts'

type Props = {
  receipts: Receipt[]
  /** Piilota kaupan nimi (esim. kaupan omalla sivulla) */
  hideStore?: boolean
}

/** Tiivis lista ostoksista: kuitit kaupan nimellä, yksittäiset tuotteen nimellä. */
export default function PurchaseList({ receipts, hideStore = false }: Props) {
  return (
    <ul className="mini-list">
      {receipts.map((r) => {
        const single = r.kind === 'single'
        const count = r.receipt_items.length
        const title = single
          ? (r.receipt_items[0]?.name ?? 'Ostos')
          : hideStore
            ? `Kuitti, ${count} ${count === 1 ? 'tuote' : 'tuotetta'}`
            : r.store || 'Kuitti'
        const meta = [
          formatDate(r.purchased_on),
          single ? (!hideStore && r.store) || 'yksittäinen' : !hideStore && 'kuitti',
        ].filter(Boolean)
        const saved = savedOf(r)
        return (
          <li key={r.id}>
            <Link to={`/kuitit/${r.id}`} className="mini-row">
              <div className="receipt-main">
                <div className="receipt-store">{title}</div>
                <div className="muted receipt-meta">{meta.join(' · ')}</div>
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
  )
}
