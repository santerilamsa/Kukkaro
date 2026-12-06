import { describe, expect, it } from 'vitest'
import { findReceiptRect } from './receiptRect'

const W = 160
const H = 100

/** Keksitty kuva: tumma tausta, paperi sarakkeilla [x0, x1) ja riveillä [5, 95); sarake -> kirkkaus */
function photo(x0: number, x1: number, brightness: (x: number) => number, background = 30): Float32Array {
  const gray = new Float32Array(W * H).fill(background)
  for (let y = 5; y < 95; y++) for (let x = x0; x < x1; x++) gray[y * W + x] = brightness(x)
  return gray
}

describe('findReceiptRect', () => {
  it('löytää tasaisesti valaistun kuitin ja jättää taustaa reunoille', () => {
    const rect = findReceiptRect(photo(40, 120, () => 220), W, H)!
    expect(rect).not.toBeNull()
    expect(rect.x * W).toBeLessThanOrEqual(40)
    expect((rect.x + rect.w) * W).toBeGreaterThanOrEqual(120)
    expect(rect.w).toBeLessThan(0.8)
  })

  it('ei jätä varjoon jäävää paperin reunaa pois (teksti ja hinnat reunoilla)', () => {
    // Keskellä kirkas paperi, molemmilla reunoilla 6 saraketta varjossa olevaa paperia
    const shadowed = (x: number) => (x >= 55 && x < 105 ? 220 : 90)
    const rect = findReceiptRect(photo(49, 111, shadowed), W, H)!
    expect(rect).not.toBeNull()
    expect(rect.x * W).toBeLessThanOrEqual(49)
    expect((rect.x + rect.w) * W).toBeGreaterThanOrEqual(111)
  })

  it('palauttaa null, kun selvää paperialuetta ei löydy', () => {
    expect(findReceiptRect(new Float32Array(W * H).fill(30), W, H)).toBeNull()
    expect(findReceiptRect(new Float32Array(W * H).fill(200), W, H)).toBeNull()
  })

  it('pysyy kuvan sisällä', () => {
    const rect = findReceiptRect(photo(5, 150, () => 220), W, H)
    if (rect) {
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.y).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.w).toBeLessThanOrEqual(1)
      expect(rect.y + rect.h).toBeLessThanOrEqual(1)
    }
  })
})
