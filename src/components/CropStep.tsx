import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, RotateCw, X } from 'lucide-react'
import { loadImage } from '../lib/loadImage'
import { findReceiptRect, MIN_RECT, type Rect } from '../lib/receiptRect'

type Drag = { mode: 'move' | 'nw' | 'ne' | 'sw' | 'se'; startX: number; startY: number; start: Rect }

const MIN = MIN_RECT
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Piirtää kuvan kanvakselle käännettynä (0/90/180/270 astetta) */
async function rotatedCanvas(file: File, turns: number): Promise<HTMLCanvasElement> {
  const src = await loadImage(file)
  const sideways = turns % 2 === 1
  const c = document.createElement('canvas')
  c.width = sideways ? src.height : src.width
  c.height = sideways ? src.width : src.height
  const ctx = c.getContext('2d')!
  ctx.translate(c.width / 2, c.height / 2)
  ctx.rotate((turns * Math.PI) / 2)
  ctx.drawImage(src.image, -src.width / 2, -src.height / 2)
  src.close()
  return c
}

/** Arvaa kuitin paikan kuvasta; null, jos selvää paperialuetta ei löydy */
function detectReceipt(canvas: HTMLCanvasElement): Rect | null {
  const w = 160
  const h = Math.max(1, Math.round((canvas.height / canvas.width) * w))
  const s = document.createElement('canvas')
  s.width = w
  s.height = h
  const ctx = s.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(canvas, 0, 0, w, h)
  const d = ctx.getImageData(0, 0, w, h).data
  const gray = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
  return findReceiptRect(gray, w, h)
}

type Props = {
  file: File
  onCancel: () => void
  /** Rajattu (ja käännetty) kuva luettavaksi */
  onConfirm: (cropped: File) => void
}

/**
 * Rajausvaihe ennen tekstintunnistusta: vedä kulmista kuitin reunoille,
 * siirrä rajausta sisältä vetämällä, käännä tarvittaessa.
 */
export default function CropStep({ file, onCancel, onConfirm }: Props) {
  const [turns, setTurns] = useState(0)
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [rect, setRect] = useState<Rect>({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)

  // Kuva (käännettynä) esikatseluun
  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null
    rotatedCanvas(file, turns)
      .then((c) => {
        if (cancelled) return
        setCanvas(c)
        // Kuvan avautuessa ja käännettäessä ehdotetaan kuitin aluetta valmiiksi
        const guess = detectReceipt(c)
        if (guess) setRect(guess)
        // Esikatselu pienempänä: koko kuvan koodaus hidastaa tai kaataa puhelimessa
        const k = Math.min(1, 1600 / Math.max(c.width, c.height))
        const p = document.createElement('canvas')
        p.width = Math.max(1, Math.round(c.width * k))
        p.height = Math.max(1, Math.round(c.height * k))
        p.getContext('2d')!.drawImage(c, 0, 0, p.width, p.height)
        p.toBlob(
          (b) => {
            if (cancelled) return
            if (!b) return setError('Kuvan esikatselua ei voitu tehdä.')
            objectUrl = URL.createObjectURL(b)
            setUrl(objectUrl)
          },
          'image/jpeg',
          0.85,
        )
      })
      .catch((err: Error) => {
        if (!cancelled) setError(`Kuvaa ei voitu avata (${err.message || 'tuntematon virhe'}). Kokeile toista kuvaa tai kuvaa JPEG-muodossa.`)
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [file, turns])

  function onPointerDown(e: ReactPointerEvent, mode: Drag['mode']) {
    e.preventDefault()
    e.stopPropagation()
    // Pitää vedon kulmassa, vaikka sormi lipsahtaisi sen ulkopuolelle
    try {
      ;(e.target as Element).setPointerCapture(e.pointerId)
    } catch {
      // Osa selaimista ei salli kaappausta: veto toimii silti alueen sisällä
    }
    drag.current = { mode, startX: e.clientX, startY: e.clientY, start: rect }
  }

  function onPointerMove(e: ReactPointerEvent) {
    const d = drag.current
    const el = box.current
    if (!d || !el) return
    const b = el.getBoundingClientRect()
    const dx = (e.clientX - d.startX) / b.width
    const dy = (e.clientY - d.startY) / b.height
    const s = d.start
    if (d.mode === 'move') {
      setRect({ ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) })
      return
    }
    let { x, y, w, h } = s
    if (d.mode.includes('w')) {
      const nx = clamp(s.x + dx, 0, s.x + s.w - MIN)
      w = s.w + (s.x - nx)
      x = nx
    }
    if (d.mode.includes('e')) w = clamp(s.w + dx, MIN, 1 - s.x)
    if (d.mode.includes('n')) {
      const ny = clamp(s.y + dy, 0, s.y + s.h - MIN)
      h = s.h + (s.y - ny)
      y = ny
    }
    if (d.mode.includes('s')) h = clamp(s.h + dy, MIN, 1 - s.y)
    setRect({ x, y, w, h })
  }

  const endDrag = () => (drag.current = null)

  async function confirm() {
    if (!canvas) return
    setBusy(true)
    const sx = Math.round(rect.x * canvas.width)
    const sy = Math.round(rect.y * canvas.height)
    const sw = Math.round(rect.w * canvas.width)
    const sh = Math.round(rect.h * canvas.height)
    const out = document.createElement('canvas')
    out.width = sw
    out.height = sh
    out.getContext('2d')!.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh)
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'))
    if (blob) onConfirm(new File([blob], 'kuitti-rajattu.png', { type: 'image/png' }))
    else setBusy(false)
  }

  const pct = (v: number) => `${v * 100}%`

  return (
    <div className="crop-step">
      <p className="muted scan-text">
        Vedä kulmista kuitin reunoille, jotta tausta jää pois. Rajausta voi siirtää vetämällä sen keskeltä.
      </p>

      <div className="crop-area" ref={box} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {url ? (
          <img src={url} alt="Kuitin kuva rajattavaksi" draggable={false} />
        ) : error ? (
          <div className="crop-loading alert alert-error">{error}</div>
        ) : (
          <div className="crop-loading muted">Ladataan kuvaa…</div>
        )}
        {url && (
          <div
            className="crop-rect"
            style={{ left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h) }}
            onPointerDown={(e) => onPointerDown(e, 'move')}
            role="presentation"
          >
            {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
              <span
                key={corner}
                className={`crop-handle crop-${corner}`}
                onPointerDown={(e) => onPointerDown(e, corner)}
                aria-hidden="true"
              />
            ))}
          </div>
        )}
      </div>

      <div className="quick-actions crop-actions">
        <button type="button" className="btn btn-primary" onClick={confirm} disabled={!canvas || busy}>
          <Check size={18} /> Lue kuitti
        </button>
        <button type="button" className="btn" onClick={() => setTurns((t) => (t + 1) % 4)} disabled={busy}>
          <RotateCw size={18} /> Käännä
        </button>
        <button type="button" className="btn btn-link" onClick={() => setRect({ x: 0, y: 0, w: 1, h: 1 })} disabled={busy}>
          Koko kuva
        </button>
        <button type="button" className="btn btn-link" onClick={onCancel} disabled={busy}>
          <X size={16} /> Peruuta
        </button>
      </div>
    </div>
  )
}
