import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import PriceChart from '../components/PriceChart'
import RenameProduct from '../components/RenameProduct'
import { formatDate, formatEur } from '../lib/format'
import { itemIdsOfProduct, nameKey, productHistories, type PricePoint } from '../lib/stats'
import { useShoppingData } from '../lib/useShoppingData'

/** Keskihinta kaupoittain, halvin ensin */
function byStore(points: PricePoint[]) {
  const groups = new Map<string, { name: string; prices: number[] }>()
  for (const p of points) {
    if (!p.store?.trim()) continue
    const k = nameKey(p.store)
    const g = groups.get(k) ?? { name: p.store.trim(), prices: [] }
    g.prices.push(p.price)
    groups.set(k, g)
  }
  return [...groups.values()]
    .map((g) => ({ name: g.name, count: g.prices.length, avg: g.prices.reduce((s, v) => s + v, 0) / g.prices.length }))
    .sort((a, b) => a.avg - b.avg)
}

export default function ProductPrice() {
  const { tuote = '' } = useParams<{ tuote: string }>()
  const { receipts, error, reload } = useShoppingData()
  const navigate = useNavigate()

  const back = (
    <Link to="/hinnat" className="back-link">
      <ArrowLeft size={16} /> Hintaseuranta
    </Link>
  )

  if (error || !receipts) {
    return (
      <section>
        {back}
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

  const products = productHistories(receipts)
  const product = products.find((p) => p.key === tuote)
  if (!product) {
    return (
      <section>
        {back}
        <h1>Tuotetta ei löytynyt</h1>
      </section>
    )
  }

  const { points, min, max, avg, last } = product
  const cheapest = points.find((p) => p.price === min)!
  const priciest = points.find((p) => p.price === max)!
  const vsAvg = avg > 0 ? Math.round(((last.price - avg) / avg) * 100) : 0
  const stores = byStore(points)

  return (
    <section>
      {back}
      <div className="page-head">
        <h1>{product.name}</h1>
        <RenameProduct
          key={product.key}
          name={product.name}
          otherNames={products.filter((p) => p.key !== product.key).map((p) => p.name)}
          itemIds={itemIdsOfProduct(receipts, product.key)}
          onRenamed={(newName) => {
            reload()
            navigate(`/hinnat/${encodeURIComponent(nameKey(newName))}`, { replace: true })
          }}
        />
      </div>

      <div className="card">
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Viimeksi maksoit</div>
            <div className="summary-value">{formatEur(last.price)}</div>
          </div>
          <div>
            <div className="summary-caption">Keskihinta</div>
            <div className="summary-value">{formatEur(avg)}</div>
          </div>
        </div>
        <p className="summary-notes muted">
          {points.length === 1
            ? 'Ostettu vasta kerran. Hintakehitys näkyy, kun ostat tuotteen uudelleen.'
            : vsAvg === 0
              ? 'Viimeisin hinta oli keskihinnan verran.'
              : `Viimeisin hinta oli ${Math.abs(vsAvg)} % keskihintaa ${vsAvg < 0 ? 'halvempi' : 'kalliimpi'}.`}
        </p>
        {points.length > 1 && (
          <dl className="price-facts">
            <div>
              <dt>Halvin</dt>
              <dd>
                {formatEur(min)} <span className="muted">· {formatDate(cheapest.date)}{cheapest.store ? `, ${cheapest.store}` : ''}</span>
              </dd>
            </div>
            <div>
              <dt>Kallein</dt>
              <dd>
                {formatEur(max)} <span className="muted">· {formatDate(priciest.date)}{priciest.store ? `, ${priciest.store}` : ''}</span>
              </dd>
            </div>
          </dl>
        )}
      </div>

      {points.length > 1 && (
        <div className="card">
          <div className="card-label">Hinnan kehitys</div>
          <PriceChart points={points} />
        </div>
      )}

      {stores.length > 1 && (
        <div className="card">
          <div className="card-label">Keskihinta kaupoittain</div>
          <ul className="store-prices">
            {stores.map((s, i) => (
              <li key={s.name}>
                <span>
                  {s.name}
                  {i === 0 && <span className="badge">Halvin</span>}
                </span>
                <span className="muted">
                  {s.count} {s.count === 1 ? 'osto' : 'ostoa'}
                </span>
                <strong>{formatEur(s.avg)}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="card-label">Kaikki ostot</div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Päivä</th>
                <th scope="col">Kauppa</th>
                <th scope="col">Maksoit</th>
                <th scope="col">Normaali</th>
                <th scope="col">Alennus</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p, i) => (
                <tr key={i}>
                  <th scope="row">
                    <Link to={`/kuitit/${p.receiptId}`} className="table-link">
                      {formatDate(p.date)}
                    </Link>
                  </th>
                  <td className="text-left">{p.store ?? '–'}</td>
                  <td>{formatEur(p.price)}</td>
                  <td className="muted">{formatEur(p.normal)}</td>
                  <td className={p.discount > 0 ? 'saved' : 'muted'}>
                    {p.discount > 0 ? `−${formatEur(p.discount)}` : '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
