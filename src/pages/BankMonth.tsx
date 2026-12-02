import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Trash2 } from 'lucide-react'
import CategoryBars from '../components/CategoryBars'
import MonthSwitch from '../components/MonthSwitch'
import PayeeList from '../components/PayeeList'
import RecurringPayments from '../components/RecurringPayments'
import RuleOffer from '../components/RuleOffer'
import {
  applyRule,
  deleteImport,
  deleteRule,
  fetchImports,
  fetchRules,
  fetchSpendingCategories,
  fetchTransactions,
  saveRule,
  setTransactionCategory,
  type BankImport,
  type SavedRule,
  type SavedTransaction,
  type SpendingCategory,
} from '../lib/bank/bankData'
import { normalize } from '../lib/bank/categorize'
import { bankMonth, importSummaries, latestMonth, type ImportSummary } from '../lib/bank/monthView'
import { defaultKeyword, transactionsForRule } from '../lib/bank/rules'
import { formatDate, formatEur } from '../lib/format'
import { currentMonthKey, isMonthKey } from '../lib/stats'

type Data = {
  transactions: SavedTransaction[]
  categories: SpendingCategory[]
  imports: BankImport[]
  rules: SavedRule[]
}

/** Ehdotus säännöksi juuri korjatun tapahtuman alla, tai tallennuksen tulos */
type Offer = { txId: string; categoryId: string; keyword: string; saving: boolean; error?: string; done?: string }

/** Aikaleima paikallisen ajan päivämääräksi "2026-12-02" */
const localDate = (timestamp: string) => new Date(timestamp).toLocaleDateString('sv-SE')

const countText = (n: number) => `${n} ${n === 1 ? 'tapahtuma' : 'tapahtumaa'}`

export default function BankMonth() {
  const [data, setData] = useState<Data | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [onlyUncategorized, setOnlyUncategorized] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteStatus, setDeleteStatus] = useState<{ error: boolean; text: string } | null>(null)
  const [offer, setOffer] = useState<Offer | null>(null)
  const [ruleError, setRuleError] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchTransactions(), fetchSpendingCategories(), fetchImports(), fetchRules()])
      .then(
        ([transactions, categories, imports, rules]) =>
          !cancelled && setData({ transactions, categories, imports, rules }),
      )
      .catch((e: Error) => !cancelled && setLoadError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  const status = deleteStatus && (
    <p className={`alert ${deleteStatus.error ? 'alert-error' : 'alert-info'}`} role="status">
      {deleteStatus.text}
    </p>
  )

  const categoryName = (id: string) => data?.categories.find((c) => c.id === id)?.name ?? ''

  async function removeRule(rule: SavedRule) {
    if (!window.confirm(`Poistetaanko sääntö ”${rule.keyword}”?\n\nJo luokitellut tapahtumat säilyvät ennallaan.`)) return
    setRuleError(null)
    try {
      await deleteRule(rule.id)
      setData((d) => d && { ...d, rules: d.rules.filter((r) => r.id !== rule.id) })
    } catch (err) {
      setRuleError(`Säännön poisto epäonnistui: ${(err as Error).message}`)
    }
  }

  // Näytetään myös tyhjässä näkymässä: säännöt vaikuttavat seuraaviin tuonteihin, vaikka tapahtumia ei ole
  const rulesCard = data && (data.rules.length > 0 || ruleError) && (
    <div className="card">
      <div className="card-label">Omat säännöt</div>
      {ruleError && (
        <p className="alert alert-error" role="alert">
          {ruleError}
        </p>
      )}
      <ul className="mini-list">
        {data.rules.map((r) => (
          <li key={r.id} className="bank-import">
            <div className="receipt-main">
              <div className="text-strong">{r.keyword}</div>
              <div className="muted receipt-meta">{categoryName(r.categoryId)}</div>
            </div>
            <button
              type="button"
              className="btn btn-danger"
              aria-label={`Poista sääntö ${r.keyword}`}
              onClick={() => removeRule(r)}
            >
              <Trash2 size={16} /> Poista
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  if (loadError || !data || data.transactions.length === 0) {
    return (
      <section>
        <h1>Tilimenot</h1>
        {status}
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
        {rulesCard}
      </section>
    )
  }

  const kk = params.get('kk')
  // Oletuksena uusin kuukausi, jolta on tapahtumia: tiliote tuodaan yleensä jälkikäteen
  const month = isMonthKey(kk) ? kk : (latestMonth(data.transactions) ?? currentMonthKey())
  const view = bankMonth(data.transactions, data.categories, month)
  // Juuri korjattu rivi pysyy näkyvissä suodatettunakin, kunnes sääntöehdotus on käsitelty
  const filtered = onlyUncategorized && view.uncategorized > 0
  const rows = filtered
    ? view.transactions.filter((t) => t.categoryId === null || t.id === offer?.txId)
    : view.transactions

  async function changeCategory(id: string, categoryId: string | null) {
    setSaving(id)
    setSaveError(null)
    try {
      await setTransactionCategory(id, categoryId)
      const manual = categoryId !== null
      setData(
        (d) => d && { ...d, transactions: d.transactions.map((t) => (t.id === id ? { ...t, categoryId, manual } : t)) },
      )
      const tx = data?.transactions.find((t) => t.id === id)
      setOffer(categoryId && tx ? { txId: id, categoryId, keyword: defaultKeyword(tx), saving: false } : null)
    } catch (err) {
      setSaveError(`Kategorian tallennus epäonnistui: ${(err as Error).message}`)
    } finally {
      setSaving(null)
    }
  }

  async function createRule(current: Offer) {
    if (!data) return
    setOffer({ ...current, saving: true, error: undefined })
    try {
      const rule = await saveRule(normalize(current.keyword), current.categoryId)
      setData((d) => d && { ...d, rules: [...d.rules.filter((r) => r.id !== rule.id), rule] })
      const ids = transactionsForRule(data.transactions, data.rules, rule.keyword, rule.categoryId).map((t) => t.id)
      await applyRule(ids, rule.categoryId)
      setData(
        (d) =>
          d && {
            ...d,
            transactions: d.transactions.map((t) =>
              ids.includes(t.id) ? { ...t, categoryId: rule.categoryId, manual: false } : t,
            ),
          },
      )
      setOffer({ ...current, saving: false, done: `Sääntö tallennettu. Kategoria asetettu: ${countText(ids.length)}.` })
    } catch (err) {
      setOffer({ ...current, saving: false, error: `Säännön tallennus epäonnistui: ${(err as Error).message}` })
    }
  }

  async function removeImport(item: ImportSummary) {
    const question =
      `Poistetaanko tiliote ${formatDate(item.firstDate)} – ${formatDate(item.lastDate)} pysyvästi?\n\n` +
      `Poistettavia: ${countText(item.count)}. Myös tekemäsi kategoriakorjaukset häviävät.`
    if (!window.confirm(question)) return
    setDeleting(true)
    setDeleteStatus(null)
    try {
      await deleteImport(item.id)
      setData(
        (d) =>
          d && {
            ...d,
            imports: d.imports.filter((i) => i.id !== item.id),
            transactions: d.transactions.filter((t) => t.importId !== item.id),
          },
      )
      // Näytetty kuukausi voi nyt olla tyhjä, joten palataan uusimpaan
      setParams({}, { replace: true })
      setDeleteStatus({ error: false, text: `Tiliote poistettu (${countText(item.count)}).` })
    } catch (err) {
      setDeleteStatus({ error: true, text: `Poisto epäonnistui: ${(err as Error).message}` })
    } finally {
      setDeleting(false)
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
          <>
            <p className="muted receipt-meta">Paina kategoriaa, niin näet mihin rahaa meni.</p>
            <CategoryBars rows={view.categoryRows} showSaved={false} details={(r) => <PayeeList payees={r.payees} />} />
          </>
        )}
      </div>

      <RecurringPayments transactions={data.transactions} categories={data.categories} />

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
                  disabled={saving !== null || deleting || offer?.saving}
                  onChange={(e) => changeCategory(t.id, e.target.value || null)}
                >
                  <option value="">Luokittelematta</option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {offer?.txId === t.id && (
                  <RuleOffer
                    keyword={offer.keyword}
                    category={categoryName(offer.categoryId)}
                    transaction={t}
                    matchCount={transactionsForRule(data.transactions, data.rules, offer.keyword, offer.categoryId).length}
                    saving={offer.saving}
                    error={offer.error}
                    done={offer.done}
                    onChange={(keyword) => setOffer({ ...offer, keyword, error: undefined })}
                    onSave={() => createRule(offer)}
                    onClose={() => setOffer(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {rulesCard}

      <div className="card">
        <div className="card-label">Tuodut tiliotteet</div>
        {status}
        <ul className="mini-list">
          {importSummaries(data.imports, data.transactions).map((i) => (
            <li key={i.id} className="bank-import">
              <div className="receipt-main">
                <div className="text-strong">
                  {formatDate(i.firstDate)} – {formatDate(i.lastDate)}
                </div>
                <div className="muted receipt-meta">
                  {countText(i.count)} · tuotu {formatDate(localDate(i.importedAt))}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger"
                aria-label={`Poista tiliote ${formatDate(i.firstDate)} – ${formatDate(i.lastDate)}`}
                disabled={deleting || saving !== null}
                onClick={() => removeImport(i)}
              >
                <Trash2 size={16} /> Poista
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
