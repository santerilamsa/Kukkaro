/** Rajaus kuvan suhteellisina koordinaatteina 0–1 */
export type Rect = { x: number; y: number; w: number; h: number }

/** Pienin sallittu rajaus (8 % kuvan leveydestä/korkeudesta) */
export const MIN_RECT = 0.08

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Pisin yhtenäinen jakso, jossa arvo on vähintään raja */
function longestRun(values: number[], min: number): [number, number] | null {
  let best: [number, number] | null = null
  let start = -1
  for (let i = 0; i <= values.length; i++) {
    const ok = i < values.length && values[i] >= min
    if (ok && start < 0) start = i
    if (!ok && start >= 0) {
      if (!best || i - start > best[1] - best[0]) best = [start, i]
      start = -1
    }
  }
  return best
}

/**
 * Marginaali löydetyn alueen ympärille. Kirkkauteen perustuva haku löytää vain paperin valoisan
 * ytimen: kaareutuva tai rypistynyt kuitti on reunoiltaan varjossa, ja siellä ovat tuotenimien
 * alut ja hinnat. Parempi liikaa taustaa kuin puuttuva teksti: paikallinen mustavalkoistus
 * (ocr.ts) selviää taustasta, mutta pois rajattua tekstiä ei saa takaisin.
 */
const PAD_X_OF_WIDTH = 0.15
const PAD_Y_OF_HEIGHT = 0.03
const PAD_MIN = 0.02

/**
 * Arvaa kuitin paikan harmaasävykuvasta (rivi kerrallaan, w × h): kirkkain yhtenäinen alue
 * (paperi) tummaa taustaa vasten. Palauttaa null, jos selvää paperialuetta ei löydy;
 * silloin käytetään oletusrajausta.
 */
export function findReceiptRect(gray: ArrayLike<number>, w: number, h: number): Rect | null {
  const hist = new Array<number>(256).fill(0)
  for (let i = 0; i < w * h; i++) hist[Math.round(gray[i])]++

  // Otsun menetelmä: raja, joka erottaa vaalean paperin tummasta taustasta
  let sum = 0
  for (let t = 0; t < 256; t++) sum += t * hist[t]
  let wB = 0
  let sumB = 0
  let best = 0
  let first = 128
  let last = 128
  for (let t = 0; t < 256; t++) {
    wB += hist[t]
    if (wB === 0) continue
    const wF = w * h - wB
    if (wF === 0) break
    sumB += t * hist[t]
    const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2
    if (between > best) {
      best = between
      first = last = t
    } else if (between === best) {
      last = t
    }
  }
  // Tasatilanteessa (kaksi tasaista sävyä) raja on välin keskellä, ei sen alareunassa
  let threshold = (first + last) / 2

  // Varjossa oleva paperi on tummempaa kuin valoisa, joten raja otetaan Otsua alempaa
  threshold *= 0.8

  const cols = new Array<number>(w).fill(0)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (gray[y * w + x] > threshold) cols[x]++
  const xs = longestRun(
    cols.map((c) => c / h),
    (0.3 * Math.max(...cols)) / h,
  )
  if (!xs) return null
  // Rivit lasketaan vain löydetyltä paperin leveydeltä
  const rowFrac = new Array<number>(h).fill(0)
  for (let y = 0; y < h; y++) {
    let c = 0
    for (let x = xs[0]; x < xs[1]; x++) if (gray[y * w + x] > threshold) c++
    rowFrac[y] = c / (xs[1] - xs[0])
  }
  const ys = longestRun(rowFrac, 0.3)
  if (!ys) return null

  const padX = Math.max(PAD_MIN, (PAD_X_OF_WIDTH * (xs[1] - xs[0])) / w)
  const padY = Math.max(PAD_MIN, (PAD_Y_OF_HEIGHT * (ys[1] - ys[0])) / h)
  const x = clamp(xs[0] / w - padX, 0, 1)
  const y = clamp(ys[0] / h - padY, 0, 1)
  const rect = { x, y, w: clamp(xs[1] / w + padX, 0, 1) - x, h: clamp(ys[1] / h + padY, 0, 1) - y }
  // Liian pieni tai liian laaja löytö ei ole luotettava
  const area = rect.w * rect.h
  return area < 0.15 || area > 0.97 || rect.w < MIN_RECT || rect.h < MIN_RECT ? null : rect
}
