/**
 * Kuitin kuvan tekstintunnistus selaimessa (Tesseract.js, suomen kieli).
 * Kuva ei lähde mihinkään palveluun; ensimmäisellä kerralla selain lataa
 * tunnistusohjelman ja suomen kielimallin (muutama Mt), sen jälkeen välimuistista.
 *
 * Lukutapa on eristetty tähän tiedostoon, jotta sen voi myöhemmin vaihtaa
 * tekoälyyn (esim. Claude tai Gemini) muuttamatta muuta sovellusta.
 */

import { loadImage } from './loadImage'

export type OcrProgress = { status: string; progress: number }

const statusText: Record<string, string> = {
  'loading tesseract core': 'Ladataan tunnistusta…',
  'initializing tesseract': 'Käynnistetään…',
  'loading language traineddata': 'Ladataan suomen kielimallia…',
  'initializing api': 'Käynnistetään…',
  'recognizing text': 'Luetaan kuittia…',
}

/**
 * Valmistelee valokuvan tekstintunnistusta varten:
 * 1. Koko: teksti riittävän isoksi (leveys ≥ 1600 px), mutta ei jättikuvaa.
 * 2. Paikallinen mustavalkoistus: jokaista pikseliä verrataan ympäristönsä
 *    keskiarvoon, joten varjot ja epätasainen valo eivät haittaa. Tämä oli
 *    oikeissa kuittikuvissa ratkaiseva ero: ilman sitä hintasarake katosi.
 */
async function prepareImage(file: File, mode: 'bin' | 'flat'): Promise<HTMLCanvasElement> {
  const bitmap = await loadImage(file)
  // Kuitit ovat korkeita ja kapeita, joten rajoitetaan pinta-alaa eikä pisintä sivua:
  // pituusraja kutistaisi pitkän kuitin tekstin liian pieneksi luettavaksi.
  let scale = bitmap.width < 1600 ? 1600 / bitmap.width : 1
  const MAX_PIXELS = 8_000_000
  if (bitmap.width * bitmap.height * scale * scale > MAX_PIXELS) {
    scale = Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height))
  }
  const W = Math.round(bitmap.width * scale)
  const H = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap.image, 0, 0, W, H)
  bitmap.close()

  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data
  const gray = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]

  // Integraalikuva: minkä tahansa suorakulmion summa vakioajassa
  const stride = W + 1
  const integral = new Float64Array(stride * (H + 1))
  for (let y = 0; y < H; y++) {
    let row = 0
    for (let x = 0; x < W; x++) {
      row += gray[y * W + x]
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + row
    }
  }

  const r = Math.max(8, Math.round(W / 30)) // naapuruston säde
  const C = 12 // kuinka paljon ympäristöä tummempi pikseli on mustaa
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r)
    const y1 = Math.min(H, y + r + 1)
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(W, x + r + 1)
      const sum =
        integral[y1 * stride + x1] - integral[y0 * stride + x1] - integral[y1 * stride + x0] + integral[y0 * stride + x0]
      const mean = sum / ((x1 - x0) * (y1 - y0))
      // bin: musta/valkoinen. flat: harmaa, jossa varjot tasoitettu (jakamalla ympäristön keskiarvolla)
      const v = mode === 'bin' ? (gray[y * W + x] < mean - C ? 0 : 255) : Math.min(255, (gray[y * W + x] / Math.max(mean, 1)) * 235)
      const o = (y * W + x) * 4
      d[o] = d[o + 1] = d[o + 2] = v
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

/** Kokeiltavat lukutavat järjestyksessä: ensin nopein ja yleensä paras */
const attempts: { mode: 'bin' | 'flat'; psm: PSM_MODE }[] = [
  { mode: 'bin', psm: 'column' },
  { mode: 'flat', psm: 'column' },
  { mode: 'bin', psm: 'block' },
  { mode: 'flat', psm: 'block' },
]
type PSM_MODE = 'column' | 'block'

/** Tarpeeksi hyvä tulos, jonka jälkeen muita lukutapoja ei enää kokeilla */
export const GOOD_ENOUGH = 1000

/**
 * Lukee kuitin kuvasta tekstin. Kokeilee eri lukutapoja, kunnes score(teksti)
 * on vähintään GOOD_ENOUGH, ja palauttaa parhaan pistemäärän saaneen tekstin.
 * onProgress saa suomenkielisen tilan ja edistymisen 0–1.
 */
export async function readReceiptImage(
  file: File,
  score: (text: string) => number,
  onProgress?: (p: OcrProgress) => void,
): Promise<string> {
  onProgress?.({ status: 'Valmistellaan kuvaa…', progress: 0 })
  const { createWorker, PSM } = await import('tesseract.js')
  let attempt = 0
  const worker = await createWorker('fin', undefined, {
    logger: (m) =>
      onProgress?.({
        status: (statusText[m.status] ?? 'Luetaan kuittia…') + (attempt > 0 ? ` (yritys ${attempt + 1}/${attempts.length})` : ''),
        progress: m.progress ?? 0,
      }),
  })
  try {
    let best = { text: '', score: -1 }
    for (attempt = 0; attempt < attempts.length; attempt++) {
      const a = attempts[attempt]
      const canvas = await prepareImage(file, a.mode)
      await worker.setParameters({
        // Kuitti on yksi tekstipalsta; välilyönnit säilytetään hintasarakkeen erottamiseksi
        tessedit_pageseg_mode: a.psm === 'column' ? PSM.SINGLE_COLUMN : PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
      })
      const { data } = await worker.recognize(canvas)
      const s = score(data.text)
      if (s > best.score) best = { text: data.text, score: s }
      if (s >= GOOD_ENOUGH) break
    }
    return best.text
  } finally {
    await worker.terminate()
  }
}
