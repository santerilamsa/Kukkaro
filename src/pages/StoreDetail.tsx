import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import CategoryBars from '../components/CategoryBars'
import PurchaseList from '../components/PurchaseList'
import { formatDate, formatEur } from '../lib/format'
import { categoryBreakdown, savingsRate, storeSummaries } from '../lib/stats'
import { useShoppingData } from '../lib/useShoppingData'

export default function StoreDetail() {
  const { kauppa = '' } = useParams<{ kauppa: string }>()
  const { receipts, categories, error } = useShoppingData()

  const back = (
    <Link to="/kaupat" className="back-link">
      <ArrowLeft size={16} /> Kaupat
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

  const store = storeSummaries(receipts).find((s) => s.key === kauppa)
  if (!store) {
    return (
      <section>
        {back}
        <h1>Kauppaa ei löytynyt</h1>
        <p className="muted">Tällä nimellä ei ole ostoksia.</p>
      </section>
    )
  }

  const cats = categoryBreakdown(store.receipts, categories)
  const avg = store.count > 0 ? store.spent / store.count : 0

  return (
    <section>
      {back}
      <h1>{store.name}</h1>

      <div className="card">
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Käytetty yhteensä</div>
            <div className="summary-value">{formatEur(store.spent)}</div>
          </div>
          <div>
            <div className="summary-caption">Säästit</div>
            <div className="summary-value saved">{formatEur(store.saved)}</div>
          </div>
          <div>
            <div className="summary-caption">Käyntejä</div>
            <div className="summary-value">{store.count}</div>
          </div>
        </div>
        <p className="summary-notes muted">
          Keskimäärin {formatEur(avg)} / käynti · viimeksi {formatDate(store.lastVisit)}
          {store.saved > 0 && ` · alennukset pienensivät hintoja ${savingsRate(store)} %`}
        </p>
      </div>

      <div className="home-columns">
        <div className="card">
          <div className="card-label">Kuitit ja ostokset ({store.count})</div>
          <PurchaseList receipts={store.receipts} hideStore />
        </div>
        <div className="card">
          <div className="card-label">Mitä ostat täältä</div>
          <CategoryBars rows={cats} />
        </div>
      </div>
    </section>
  )
}
