import { describe, expect, it } from 'vitest'
import { dateError, itemError, MAX_AMOUNT, MAX_NAME_LENGTH, productNameError, totalError } from './validate'

const ok = { quantity: 1, unitPrice: 5, lineTotal: 5, discount: 0 }

describe('itemError', () => {
  it('hyväksyy tavallisen, ilmaisen ja rajalla olevan rivin', () => {
    expect(itemError('Maito', ok)).toBeNull()
    expect(itemError('Näyte', { ...ok, unitPrice: 0, lineTotal: 0 })).toBeNull()
    expect(itemError('Auto', { ...ok, unitPrice: MAX_AMOUNT, lineTotal: MAX_AMOUNT })).toBeNull()
  })

  it.each([
    [{ unitPrice: -5, lineTotal: -5 }, /negatiivinen/],
    [{ unitPrice: 1e12, lineTotal: 1e12 }, /Hinta on liian suuri/],
    [{ quantity: 500, unitPrice: 1000, lineTotal: 500_000 }, /Hinta on liian suuri/],
    [{ quantity: 1e8, unitPrice: 0, lineTotal: 0 }, /Määrä on liian suuri/],
    [{ discount: 1e12 }, /Alennus on liian suuri/],
  ])('hylkää %o', (patch, message) => {
    expect(itemError('X', { ...ok, ...patch })).toMatch(message)
  })
})

describe('totalError', () => {
  it('rajaa koko kuitin summan', () => {
    expect(totalError(MAX_AMOUNT)).toBeNull()
    expect(totalError(MAX_AMOUNT + 0.01)).toMatch(/liian suuri/)
  })
})

describe('dateError', () => {
  it('sallii tämän päivän ja menneet, hylkää tulevat', () => {
    expect(dateError('2026-12-02', '2026-12-02')).toBeNull()
    expect(dateError('2025-01-31', '2026-12-02')).toBeNull()
    expect(dateError('2026-12-03', '2026-12-02')).toMatch(/tulevaisuudessa/)
  })
})

describe('productNameError', () => {
  it('hyväksyy tavallisen nimen', () => {
    expect(productNameError('Pirkka maito 1 l')).toBeNull()
  })

  it('hylkää tyhjän ja pelkistä väleistä koostuvan nimen', () => {
    expect(productNameError('')).toMatch('nimi')
    expect(productNameError('   ')).toMatch('nimi')
  })

  it('hylkää liian pitkän nimen', () => {
    expect(productNameError('a'.repeat(MAX_NAME_LENGTH))).toBeNull()
    expect(productNameError('a'.repeat(MAX_NAME_LENGTH + 1))).toMatch('pitkä')
  })
})
