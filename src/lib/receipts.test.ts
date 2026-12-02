import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveReceipt, type ReceiptInput } from './receipts'

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }))

vi.mock('./supabase', () => ({ supabase: db }))

const item = { name: 'Maito', category_id: null, quantity: 1, price: 1.1, discount_amount: 0, discount_percent: null }
const input: ReceiptInput = {
  store: '  Lidl ',
  purchased_on: '2026-12-02',
  items: [item, { ...item, name: 'Leipä', price: 2.2 }],
}

describe('saveReceipt', () => {
  beforeEach(() => {
    db.rpc.mockReset().mockResolvedValue({ data: 'kuitti-1', error: null })
    db.from.mockReset()
  })

  it('tallentaa yhdellä tietokantakutsulla', async () => {
    expect(await saveReceipt(input, 'kuitti-1')).toBe('kuitti-1')
    expect(db.rpc).toHaveBeenCalledTimes(1)
    expect(db.rpc).toHaveBeenCalledWith('save_receipt', {
      p_receipt_id: 'kuitti-1',
      p_store: 'Lidl',
      p_purchased_on: '2026-12-02',
      p_total: 3.3,
      p_kind: 'receipt',
      p_source: 'manual',
      p_items: input.items,
    })
    // Erillisiä taulukyselyitä ei saa olla, muuten tallennus voi jäädä puolitiehen
    expect(db.from).not.toHaveBeenCalled()
  })

  it('uudella kuitilla tunniste on null', async () => {
    await saveReceipt({ ...input, store: ' ' })
    expect(db.rpc.mock.calls[0][1]).toMatchObject({ p_receipt_id: null, p_store: null })
  })

  it('välittää virheen', async () => {
    db.rpc.mockResolvedValue({ data: null, error: { message: 'katkos' } })
    await expect(saveReceipt(input)).rejects.toThrow('katkos')
  })
})
