import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import CategoryBars from '../components/CategoryBars'
import MonthSwitch from '../components/MonthSwitch'
import {
  fetchSpendingCategories,
  fetchTransactions,
  setTransactionCategory,
  type SavedTransaction,
  type SpendingCategory,
} from '../lib/bank/bankData'
import { bankMonth, latestMonth } from '../lib/bank/monthView'
import { formatDate, formatEur } from '../lib/format'
import { currentMonthKey, isMonthKey } from '../lib/stats'

type Data = { transactions: SavedTransaction[]; categories: SpendingCategory[] }

export default function BankMonth() {
  const [data, setData] = useState<Data | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [onlyUncategorized, setOnlyUncategorized] = useState(false)
  const [params, setParams] = useSearchParams()

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchTransactions(), fetchSpendingCategories()])
      .then(([transactions, categories]) => !cancelled && setData({ transactions, categories }))
      .catch((e: Error) => !cancelled && setLoadError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  if (loadError || !data || data.transactions.length === 0) {
    return (
      <section>
        <h1>Tilimenot</h1>
        {loadError ? (
          <p className="alert alert-error" role="alert">
            Tietojen haku epäonnistui: {loadError}
          </p>
        ) : !data ? (
          <p className="muted">Ladataan…</p>
        ) : (
          <div className="card empty">
            <p>Tilitapahtumia ei ole vielä tuotu.</p>
            <Link to="/tiliote/tuonti" className="btn btn-primary">
              Tuo tiliote
            </Link>
          </div>
        )}
      </section>
    )
  }

  const kk = params.get('kk')
  // Oletuksena uusin kuukausi, jolta on tapahtumia: tiliote tuodaan yleensä jälkikäteen
  const month = isMonthKey(kk) ? kk : (latestMonth(data.transactions) ?? currentMonthKey())
  const view = bankMonth(data.transactions, data.categories, month)
  const filtered = onlyUncategorized && view.uncategorized > 0
  const rows = filtered ? view.transactions.filter((t) => t.categoryId === null) : view.transactions

  async function changeCategory(id: string, categoryId: string | null) {
    setSaving(id)
    setSaveError(null)
    try {
      await setTransactionCategory(id, categoryId)
      setData((d) => d && { ...d, transactions: d.transactions.map((t) => (t.id === id ? { ...t, categoryId } : t)) })
    } catch (err) {
      setSaveError(`Kategorian tallennus epäonnistui: ${(err as Error).message}`)
    } finally {
      setSaving(null)
    }
  }

  return (
    <section>
      <h1>Tilimenot</h1>
      <MonthSwitch month={month} onChange={(key) => setParams({ kk: key }, { replace: true })} />

      <div className="card">
        <div className="summary-grid">
          <div>
            <div className="summary-caption">Menot</div>
            <div className="summary-value">{formatEur(view.expenses)}</div>
          </div>
          <div>
            <div className="summary-caption">Tulot</div>
            <div className="summary-value">{formatEur(view.income)}</div>
          </div>
          <div>
            <div className="summary-caption">Erotus</div>
            <div className="summary-value">{formatEur(view.income - view.expenses)}</div>
          </div>
        </div>
        <p className="summary-notes muted">Omat siirrot eivät kuulu menoihin eivätkä tuloihin.</p>
      </div>

      <div className="card">
        <div className="card-label">Menot kategorioittain</div>
        {view.categoryRows.length === 0 ? (
          <p className="muted">Ei menoja tässä kuussa.</p>
        ) : (
          <CategoryBars rows={view.categoryRows} showSaved={false} />
        )}
      </div>

      <div className="card">
        <div className="card-label">Tapahtumat ({view.transactions.length})</div>
        {view.uncategorized > 0 && (
          <div className="tabs" role="group" aria-label="Näytettävät tapahtumat">
            <button
              type="button"
              className={`tab ${filtered ? '' : 'is-active'}`}
              aria-pressed={!filtered}
              onClick={() => setOnlyUncategorized(false)}
            >
              Kaikki <span className="tab-count">{view.transactions.length}</span>
            </button>
            <button
              type="button"
              className={`tab ${filtered ? 'is-active' : ''}`}
              aria-pressed={filtered}
              onClick={() => setOnlyUncategorized(true)}
            >
              Luokittelematta <span className="tab-count">{view.uncategorized}</span>
            </button>
          </div>
        )}

        {saveError && (
          <p className="alert alert-error" role="alert">
            {saveError}
          </p>
        )}

        {rows.length === 0 ? (
          <p className="muted">Ei tapahtumia tässä kuussa.</p>
        ) : (
          <ul className="mini-list">
            {rows.map((t) => (
              <li key={t.id} className="bank-tx">
                <div className="receipt-main">
                  <div className="receipt-store">{t.counterparty}</div>
                  <div className="muted receipt-meta">{[formatDate(t.paidOn), t.message].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="receipt-total">
                  {t.amount > 0 ? '+' : ''}
                  {formatEur(t.amount)}
                </div>
                <select
                  className={`bank-category ${t.categoryId === null ? 'is-missing' : ''}`}
                  aria-label={`Kategoria: ${t.counterparty}, ${formatDate(t.paidOn)}`}
                  value={t.categoryId ?? ''}
                  disabled={saving !== null}
                  onChange={(e) => changeCategory(t.id, e.target.value || null)}
                >
                  <option value="">Luokittelematta</option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
