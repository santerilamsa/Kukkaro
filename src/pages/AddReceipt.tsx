import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { Camera, ImageUp, RotateCcw } from 'lucide-react'
import CropStep from '../components/CropStep'
import ReceiptForm from '../components/ReceiptForm'
import { formatEur, todayIso } from '../lib/format'
import { GOOD_ENOUGH, readReceiptImage, type OcrProgress } from '../lib/ocr'
import { parsedSum, parseReceiptText, type ParsedReceipt } from '../lib/receiptParser'
import { fetchSuggestions, findProduct, saveReceipt, type Receipt, type Suggestions } from '../lib/receipts'

const round2 = (n: number) => Math.round(n * 100) / 100

/** Lukutuloksen pisteet: tuotteiden määrä, ja täysi bonus jos summa täsmää kuitin loppusummaan */
function scoreText(text: string): number {
  const parsed = parseReceiptText(text)
  if (parsed.items.length === 0) return 0
  const matches = parsed.total !== null && Math.abs(parsed.total - parsedSum(parsed)) < 0.01
  return parsed.items.length + (matches ? GOOD_ENOUGH : 0)
}

/** Jäsennetty kuitti lomakkeen alkutiedoiksi. Tutut tuotteet saavat aiemman tuoteryhmän. */
function toDraft(parsed: ParsedReceipt, suggestions: Suggestions | null): Receipt {
  const known = suggestions?.stores.find(
    (s) => s.toLocaleLowerCase('fi') === parsed.store?.toLocaleLowerCase('fi'),
  )
  return {
    id: '',
    store: known ?? parsed.store,
    purchased_on: parsed.date ?? todayIso(),
    total: parsed.total ?? parsedSum(parsed),
    source: 'image',
    kind: 'receipt',
    receipt_items: parsed.items.map((i) => ({
      name: i.name,
      category_id: findProduct(suggestions, i.name)?.categoryId ?? null,
      quantity: i.quantity,
      // Lomakkeen hinta on maksettu hinta: kuitin rivihinta miinus alennus
      price: round2(i.lineTotal - i.discount),
      discount_amount: i.discount,
      discount_percent: null,
    })),
  }
}

type Scan =
  | { state: 'idle' }
  | { state: 'cropping'; file: File }
  | { state: 'reading'; progress: OcrProgress }
  | { state: 'done'; parsed: ParsedReceipt; text: string; draft: Receipt; key: number }
  | { state: 'error'; message: string; text?: string }

export default function AddReceipt() {
  const navigate = useNavigate()
  const [scan, setScan] = useState<Scan>({ state: 'idle' })
  const [preview, setPreview] = useState<string | null>(null)
  const suggestions = useRef<Suggestions | null>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const formDirty = useRef(false)
  const setFormDirty = useCallback((dirty: boolean) => {
    formDirty.current = dirty
  }, [])

  /** Saako lomakkeen muutokset korvata? Kysytään vain, jos niitä on */
  const mayDiscard = () =>
    !formDirty.current || window.confirm('Lomakkeelle tekemäsi muutokset häviävät. Jatketaanko?')

  useEffect(() => {
    fetchSuggestions()
      .then((s) => (suggestions.current = s))
      .catch(() => {})
  }, [])

  // Vapautetaan esikatselukuvan muisti
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  // Kuvan valinnan jälkeen ensin rajaus, sitten luku
  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !mayDiscard()) return
    setPreview(null)
    setScan({ state: 'cropping', file })
  }

  async function readImage(file: File) {
    setPreview(URL.createObjectURL(file))
    setScan({ state: 'reading', progress: { status: 'Valmistellaan kuvaa…', progress: 0 } })
    try {
      const text = await readReceiptImage(file, scoreText, (progress) => setScan({ state: 'reading', progress }))
      const parsed = parseReceiptText(text)
      if (parsed.items.length === 0) {
        setScan({
          state: 'error',
          text,
          message:
            'Kuvasta ei löytynyt tuotteita. Kokeile ottaa kuva suoraan edestä hyvässä valossa niin, että kuitti täyttää kuvan.',
        })
        return
      }
      setScan({ state: 'done', parsed, text, draft: toDraft(parsed, suggestions.current), key: Date.now() })
    } catch (err) {
      setScan({ state: 'error', message: `Kuvan luku epäonnistui: ${(err as Error).message}` })
    }
  }

  function reset() {
    // Virheen jälkeen käsin täytetty lomake säilyy, joten kysyä tarvitsee vain luetun kuitin kohdalla
    if (scan.state === 'done' && !mayDiscard()) return
    setScan({ state: 'idle' })
    setPreview(null)
  }

  const done = scan.state === 'done' ? scan : null
  const sum = done ? parsedSum(done.parsed) : 0
  const mismatch = done && done.parsed.total !== null && Math.abs(done.parsed.total - sum) >= 0.01

  return (
    <section>
      <h1>Lisää kuitti</h1>

      <div className="card scan-card">
        <div className="card-label">Lue kuitti kuvasta</div>
        <p className="muted scan-text">
          Ota kuva kuitista tai valitse kuva puhelimesta. Teksti luetaan tällä laitteella, eikä kuvaa
          lähetetä minnekään. Tarkista lopuksi luetut tiedot.
        </p>
        <div className="quick-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => cameraInput.current?.click()}
            disabled={scan.state === 'reading' || scan.state === 'cropping'}
          >
            <Camera size={18} /> Ota kuva
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => fileInput.current?.click()}
            disabled={scan.state === 'reading' || scan.state === 'cropping'}
          >
            <ImageUp size={18} /> Valitse kuva
          </button>
          {(scan.state === 'done' || scan.state === 'error') && (
            <button type="button" className="btn btn-link" onClick={reset}>
              <RotateCcw size={16} /> Tyhjennä
            </button>
          )}
        </div>
        {/* Kaksi kenttää: capture avaa puhelimessa suoraan kameran */}
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={onFile} />

        {scan.state === 'cropping' && (
          <CropStep file={scan.file} onCancel={reset} onConfirm={readImage} />
        )}

        {scan.state === 'reading' && (
          <div className="scan-progress" role="status">
            <div className="scan-progress-text">
              <span>{scan.progress.status}</span>
              <span>{Math.round(scan.progress.progress * 100)} %</span>
            </div>
            <div className="cat-bar-track">
              <div className="cat-bar-fill" style={{ width: `${Math.round(scan.progress.progress * 100)}%` }} />
            </div>
          </div>
        )}

        {scan.state === 'error' && (
          <p className="alert alert-error" role="alert">
            {scan.message}
          </p>
        )}

        {done && (
          <p className={`alert ${mismatch ? 'alert-error' : 'alert-info'}`} role="status">
            Luettiin {done.parsed.items.length} tuotetta, yhteensä {formatEur(sum)}.
            {mismatch
              ? ` Kuitin loppusumma on ${formatEur(done.parsed.total!)}, joten jotain jäi lukematta tai luettiin väärin. Vertaa kuvaan ja korjaa.`
              : done.parsed.total !== null
                ? ' Summa täsmää kuitin loppusummaan.'
                : ' Tarkista tuotteet kuvaa vasten.'}
          </p>
        )}

        {preview && (
          <details className="scan-preview" open={scan.state !== 'idle'}>
            <summary>Näytä kuva{done ? ' ja luettu teksti' : ''}</summary>
            <div className="scan-preview-grid">
              <img src={preview} alt="Kuitin kuva" />
              {done && <pre className="scan-raw">{done.text}</pre>}
              {scan.state === 'error' && scan.text !== undefined && (
                <pre className="scan-raw">{scan.text.trim() || '(tekstiä ei luettu lainkaan)'}</pre>
              )}
            </div>
          </details>
        )}
      </div>

      <p className="muted">
        {done ? 'Tarkista ja korjaa luetut tiedot, sitten tallenna.' : 'Tai kirjaa kuitin tuotteet käsin:'}
      </p>
      <ReceiptForm
        key={done ? done.key : 'manual'}
        initial={done?.draft}
        submitLabel="Tallenna kuitti"
        onDirtyChange={setFormDirty}
        onSubmit={async (input) => {
          await saveReceipt({ ...input, source: done ? 'image' : 'manual' })
          navigate('/kuitit', { state: { message: 'Kuitti tallennettu.' } })
        }}
      />
    </section>
  )
}
