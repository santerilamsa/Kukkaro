import { useEffect, useState } from 'react'
import Markdown from '../components/Markdown'
import { formatDate } from '../lib/format'
import { fetchReports, type WeeklyReport } from '../lib/reports'

/** Aikaleima paikallisen ajan päivämääräksi */
const day = (timestamp: string) => formatDate(new Date(timestamp).toLocaleDateString('sv-SE'))

const title = (r: WeeklyReport) =>
  `${day(r.createdAt)} · ${r.newCount} ${r.newCount === 1 ? 'uusi tapahtuma' : 'uutta tapahtumaa'}`

export default function Reports() {
  const [reports, setReports] = useState<WeeklyReport[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchReports()
      .then((r) => !cancelled && setReports(r))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  const [latest, ...older] = reports ?? []

  return (
    <section>
      <h1>Viikkoraportit</h1>

      {error ? (
        <p className="alert alert-error" role="alert">
          Raporttien haku epäonnistui: {error}
        </p>
      ) : !reports ? (
        <p className="muted">Ladataan…</p>
      ) : !latest ? (
        <div className="card empty">
          <p>Raportteja ei vielä ole.</p>
          <p className="muted">
            Raportti syntyy, kun tuot tiliotteen ja pyydät Claude Codessa: ”tee viikkoraportti”.
          </p>
        </div>
      ) : (
        <>
          <article className="card">
            <h2 className="card-label">{title(latest)}</h2>
            <Markdown source={latest.body} />
          </article>

          {older.length > 0 && (
            <div className="card">
              <div className="card-label">Aiemmat raportit</div>
              {older.map((r) => (
                <details key={r.id} className="report-old">
                  <summary>{title(r)}</summary>
                  <Markdown source={r.body} />
                </details>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
