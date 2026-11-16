import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Search } from 'lucide-react'
import { formatDate, formatEur } from '../lib/format'
import { nameKey, productHistories } from '../lib/stats'
import { useShoppingData } from '../lib/useShoppingData'

export default function Prices() {
  const { receipts, error } = useShoppingData()
  const [query, setQuery] = useState('')

  if (error || !receipts) {
    return (
      <section>
        <h1>Hintaseuranta</h1>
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

  const q = nameKey(query)
  const products = productHistories(receipts).filter((p) => !q || p.key.includes(q))

  return (
    <section>
      <h1>Hintaseuranta</h1>
      <p className="muted">
        Valitse tuote nähdäksesi, miten sen hinta on vaihdellut. Tuotteet tunnistetaan nimestä, joten
        kirjoita sama tuote aina samalla nimellä (isoilla kirjaimilla ei ole väliä).
      </p>

      <label className="search-field">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hae tuotetta, esim. jauheliha"
          aria-label="Hae tuotetta"
        />
      </label>

      {products.length === 0 ? (
        <div className="card empty">
          <p>{query ? 'Ei hakua vastaavia tuotteita.' : 'Ei vielä tuotteita.'}</p>
        </div>
      ) : (
        <ul className="receipt-list">
          {products.map((p) => {
            const n = p.points.length
            const varies = p.max - p.min >= 0.01
            return (
              <li key={p.key}>
                <Link to={`/hinnat/${encodeURIComponent(p.key)}`} className="receipt-row">
                  <div className="receipt-main">
                    <div className="receipt-store">{p.name}</div>
                    <div className="muted receipt-meta">
                      {n} {n === 1 ? 'osto' : 'ostoa'} · viimeksi {formatDate(p.last.date)}
                    </div>
                  </div>
                  <div className="receipt-sums">
                    <div className="receipt-total">{formatEur(p.last.price)}</div>
                    {varies && (
                      <div className="muted receipt-saved">
                        {formatEur(p.min)}–{formatEur(p.max)}
                      </div>
                    )}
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
