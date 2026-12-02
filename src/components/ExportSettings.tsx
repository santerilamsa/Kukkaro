import { useState } from 'react'
import { Download } from 'lucide-react'
import { exportCsv, exportJson, exportMonthXlsx } from '../lib/exportData'
import { currentMonthKey } from '../lib/stats'

/** Tietojen vienti: CSV Exceliin ja JSON-varmuuskopio. */
export default function ExportSettings() {
  const [busy, setBusy] = useState(false)
  const [month, setMonth] = useState(currentMonthKey())
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null)

  async function run(fn: () => Promise<number>, unit: string) {
    setBusy(true)
    setStatus(null)
    try {
      const n = await fn()
      setStatus({ error: false, text: `Viety ${n} ${unit}.` })
    } catch (err) {
      setStatus({ error: true, text: `Vienti epäonnistui: ${(err as Error).message}` })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="card-label">Tietojen vienti</div>
      <div className="budget-input-row export-row">
        <label className="field">
          <span>Kuukausi</span>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !month}
          onClick={() => run(() => exportMonthXlsx(month), 'tuoteriviä')}
        >
          <Download size={18} /> Lataa Excel
        </button>
      </div>
      <p className="muted hint">
        Excelissä on yhteenveto, tuoteryhmät, kaupat ja kaikki tuotteet valitulta kuukaudelta.
      </p>
      <p className="muted hint">
        Tallenna kopio tiedoistasi esimerkiksi kerran kuukaudessa. CSV aukeaa Excelissä (vain ostokset), JSON on täysi
        varmuuskopio, jossa ovat myös tiliotteiden tapahtumat ja säännöt.
      </p>
      <div className="quick-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => run(exportCsv, 'riviä')}>
          <Download size={18} /> Lataa CSV
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => run(exportJson, 'kuittia')}>
          <Download size={18} /> Lataa varmuuskopio
        </button>
      </div>
      {status && (
        <p className={`alert ${status.error ? 'alert-error' : 'alert-info'}`} role="status">
          {status.text}
        </p>
      )}
    </div>
  )
}
