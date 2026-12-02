import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Link } from 'react-router'
import { FileUp, RotateCcw, Save } from 'lucide-react'
import { fetchOwnRules, fetchSpendingCategories, importTransactions, type SpendingCategory } from '../lib/bank/bankData'
import { readPdfLines } from '../lib/bank/pdfText'
import { buildPreview, totalsOfTransactions, type StatementPreview } from '../lib/bank/preview'
import { formatDate, formatEur } from '../lib/format'

type State =
  | { step: 'idle' }
  | { step: 'reading' }
  | { step: 'preview'; preview: StatementPreview; categories: SpendingCategory[]; saving: boolean; error?: string }
  | { step: 'saved'; message: string }
  | { step: 'error'; message: string }

export default function BankImport() {
  const [state, setState] = useState<State>({ step: 'idle' })
  const [onlyUncategorized, setOnlyUncategorized] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const busy = state.step === 'reading' || (state.step === 'preview' && state.saving)

  async function read(file: File) {
    setState({ step: 'reading' })
    setOnlyUncategorized(false)
    try {
      const [lines, categories, rules] = await Promise.all([
        readPdfLines(file),
        fetchSpendingCategories(),
        fetchOwnRules(),
      ])
      setState({ step: 'preview', preview: buildPreview(lines, rules), categories, saving: false })
    } catch (err) {
      setState({ step: 'error', message: `Tiliotteen luku epäonnistui: ${(err as Error).message}` })
    }
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) read(file)
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && !busy) read(file)
  }

  async function save() {
    if (state.step !== 'preview') return
    setState({ ...state, saving: true, error: undefined })
    try {
      const { added, skipped } = await importTransactions(state.preview.transactions, state.categories)
      setState({
        step: 'saved',
        message:
          added === 0
            ? 'Kaikki tapahtumat oli jo tallennettu aiemmin.'
            : `Tallennettiin ${added} uutta tapahtumaa.${skipped > 0 ? ` ${skipped} oli jo tallennettu.` : ''}`,
      })
    } catch (err) {
      setState({ ...state, saving: false, error: `Tallennus epäonnistui: ${(err as Error).message}` })
    }
  }

  const shown = state.step === 'preview' ? state : null
  const totals = shown ? totalsOfTransactions(shown.preview.transactions, shown.categories) : null
  const rows = shown
    ? shown.preview.transactions.filter((t) => !onlyUncategorized || t.category === null)
    : []

  return (
    <section>
      <h1>Tuo tiliote</h1>

      <div className="card scan-card" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <div className="card-label">S-Pankin tiliote (PDF)</div>
        <p className="muted scan-text">
          Valitse tiliote tai raahaa se tähän. Tiedosto luetaan tällä laitteella. Tallennettaessa tilillesi
          siirtyvät vain tapahtumat, ei tiedostoa eikä tilinumeroita.
        </p>
        <div className="quick-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => input.current?.click()}>
            <FileUp size={18} /> Valitse tiedosto
          </button>
          {state.step !== 'idle' && (
            <button type="button" className="btn btn-link" disabled={busy} onClick={() => setState({ step: 'idle' })}>
              <RotateCcw size={16} /> Tyhjennä
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={onFile} />

        {state.step === 'reading' && (
          <p className="alert alert-info" role="status">
            Luetaan tiliotetta…
          </p>
        )}
        {state.step === 'error' && (
          <p className="alert alert-error" role="alert">
            {state.message}
          </p>
        )}
        {state.step === 'saved' && (
          <p className="alert alert-info" role="status">
            {state.message} <Link to="/tiliote">Näytä tilimenot</Link>
          </p>
        )}
      </div>

      {shown && totals && (
        <div className="card">
          <div className="card-label">
            Esikatselu: {formatDate(shown.preview.firstDate)} – {formatDate(shown.preview.lastDate)}
          </div>
          <dl className="price-facts">
            <div>
              <dt>Tapahtumia</dt>
              <dd>{shown.preview.transactions.length}</dd>
            </div>
            <div>
              <dt>Menot</dt>
              <dd>{formatEur(totals.expenses)}</dd>
            </div>
            <div>
              <dt>Tulot</dt>
              <dd>{formatEur(totals.income)}</dd>
            </div>
          </dl>

          <p className={`alert ${shown.preview.reconciled === false ? 'alert-error' : 'alert-info'}`} role="status">
            {shown.preview.reconciled === true && 'Tapahtumat täsmäävät tiliotteen saldoihin.'}
            {shown.preview.reconciled === false &&
              'Tapahtumat eivät täsmää tiliotteen saldoihin: jokin rivi on voinut jäädä lukematta tai luettiin väärin.'}
            {shown.preview.reconciled === null &&
              'Saldoja ei voitu tarkistaa. Vertaa tapahtumien määrää tiliotteeseen.'}
          </p>

          {totals.uncategorized > 0 && (
            <div className="tabs" role="group" aria-label="Näytettävät tapahtumat">
              <button
                type="button"
                className={`tab ${onlyUncategorized ? '' : 'is-active'}`}
                aria-pressed={!onlyUncategorized}
                onClick={() => setOnlyUncategorized(false)}
              >
                Kaikki <span className="tab-count">{shown.preview.transactions.length}</span>
              </button>
              <button
                type="button"
                className={`tab ${onlyUncategorized ? 'is-active' : ''}`}
                aria-pressed={onlyUncategorized}
                onClick={() => setOnlyUncategorized(true)}
              >
                Luokittelematta <span className="tab-count">{totals.uncategorized}</span>
              </button>
            </div>
          )}

          <ul className="receipt-list">
            {rows.map((t) => (
              <li key={t.archiveId}>
                <div className="receipt-row bank-row">
                  <div className="receipt-main">
                    <div className="receipt-store">{t.counterparty}</div>
                    <div className="receipt-meta muted">
                      {formatDate(t.paidOn)} · {t.category ?? 'Luokittelematta'}
                    </div>
                  </div>
                  <div className="receipt-sums">
                    <span className="receipt-total">
                      {t.amount > 0 ? '+' : ''}
                      {formatEur(t.amount)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {shown.error && (
            <p className="alert alert-error" role="alert">
              {shown.error}
            </p>
          )}
          <div className="form-actions">
            <button type="button" className="btn btn-primary" disabled={shown.saving} onClick={save}>
              <Save size={18} /> {shown.saving ? 'Tallennetaan…' : 'Tallenna tapahtumat'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
