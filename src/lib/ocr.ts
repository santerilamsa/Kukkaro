/**
 * Kuitin kuvan tekstintunnistus selaimessa (Tesseract.js, suomen kieli).
 * Kuva ei lähde mihinkään palveluun; ensimmäisellä kerralla selain lataa
 * tunnistusohjelman ja suomen kielimallin (muutama Mt), sen jälkeen välimuistista.
 *
 * Lukutapa on eristetty tähän tiedostoon, jotta sen voi myöhemmin vaihtaa
 * tekoälyyn (esim. Claude tai Gemini) muuttamatta muuta sovellusta.
 */

export type OcrProgress = { status: string; progress: number }

const statusText: Record<string, string> = {
  'loading tesseract core': 'Ladataan tunnistusta…',
  'initializing tesseract': 'Käynnistetään…',
  'loading language traineddata': 'Ladataan suomen kielimallia…',
  'initializing api': 'Käynnistetään…',
  'recognizing text': 'Luetaan kuittia…',
}

/** Pienentää ison kuvan, muuttaa harmaasävyksi ja venyttää kontrastia. */
async function prepareImage(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const longest = Math.max(bitmap.width, bitmap.height)
  // Tesseract toimii parhaiten, kun teksti on riittävän isoa mutta kuva ei valtava
  const scale = longest > 2400 ? 2400 / longest : longest < 1200 ? 1200 / longest : 1
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()

  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  // Harmaasävy ja kirkkausjakauman 2–98 % alueen venytys koko asteikolle
  const hist = new Uint32Array(256)
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])
    d[i] = d[i + 1] = d[i + 2] = g
    hist[g]++
  }
  const total = w * h
  const cut = total * 0.02
  let lo = 0
  let below = hist[0]
  while (lo < 254 && below < cut) below += hist[++lo]
  let hi = 255
  let above = hist[255]
  while (hi > lo + 1 && above < cut) above += hist[--hi]
  const range = Math.max(1, hi - lo)
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.min(255, Math.max(0, ((d[i] - lo) * 255) / range))
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

/** Lukee kuitin kuvasta tekstin. onProgress saa suomenkielisen tilan ja edistymisen 0–1. */
export async function readReceiptImage(
  file: File,
  onProgress?: (p: OcrProgress) => void,
): Promise<string> {
  onProgress?.({ status: 'Valmistellaan kuvaa…', progress: 0 })
  const canvas = await prepareImage(file)

  const { createWorker, PSM } = await import('tesseract.js')
  const worker = await createWorker('fin', undefined, {
    logger: (m) =>
      onProgress?.({ status: statusText[m.status] ?? 'Luetaan kuittia…', progress: m.progress ?? 0 }),
  })
  try {
    await worker.setParameters({
      // Kuitti on yksi tekstipalsta; välilyönnit säilytetään hintasarakkeen erottamiseksi
      tessedit_pageseg_mode: PSM.SINGLE_COLUMN,
      preserve_interword_spaces: '1',
    })
    const { data } = await worker.recognize(canvas)
    return data.text
  } finally {
    await worker.terminate()
  }
}
