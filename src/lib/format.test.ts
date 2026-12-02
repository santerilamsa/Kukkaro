import { describe, expect, it } from 'vitest'
import { amountToInput, formatDate, parseAmount, parseDiscount, parseQuantity, quantityToInput } from './format'

describe('parseAmount', () => {
  it.each([
    ['4,99', 4.99],
    ['4.99', 4.99],
    ['4,99 €', 4.99],
    ['1 234,5', 1234.5],
  ])('%s → %d', (input, expected) => expect(parseAmount(input)).toBe(expected))

  it.each(['', 'abc', '1,2,3'])('hylkää syötteen "%s"', (input) => expect(parseAmount(input)).toBeNull())
})

describe('parseDiscount', () => {
  it('lukee eurot', () => {
    expect(parseDiscount('1,50', 5)).toEqual({ amount: 1.5, percent: null })
  })

  it('laskee prosentin maksetusta hinnasta', () => {
    // 7,00 € on -30 %:n jälkeen, joten alkuperäinen oli 10,00 €
    expect(parseDiscount('-30 %', 7)).toEqual({ amount: 3, percent: 30 })
  })

  it('tyhjä tarkoittaa ei alennusta', () => {
    expect(parseDiscount('', 5)).toEqual({ amount: 0, percent: null })
  })

  it('hylkää mahdottomat arvot', () => {
    expect(parseDiscount('100%', 5)).toBeNull()
    expect(parseDiscount('30%', null)).toBeNull()
    expect(parseDiscount('abc', 5)).toBeNull()
  })
})

describe('määrät ja näyttäminen', () => {
  it('lukee määrän', () => {
    expect(parseQuantity('')).toBe(1)
    expect(parseQuantity('1,25 kg')).toBe(1.25)
    expect(parseQuantity('0')).toBeNull()
  })

  it('muotoilee arvot lomakkeelle', () => {
    expect(amountToInput(4.5)).toBe('4,50')
    expect(quantityToInput(0.5)).toBe('0,5')
  })

  it('näyttää päivän suomalaisittain', () => {
    expect(formatDate('2026-12-02')).toBe('2.12.2026')
  })
})
