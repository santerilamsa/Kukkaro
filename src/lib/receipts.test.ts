import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchReceipts, fetchSuggestions, renameItems, saveReceipt, type ReceiptInput } from './receipts'

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }))

vi.mock('./supabase', () => ({ supabase: db }))

const item = { name: 'Maito', category_id: null, quantity: 1, price: 1.1, discount_amount: 0, discount_percent: null }
const input: ReceiptInput = {
  store: '  Lidl ',
  purchased_on: '2026-12-02',
  items: [item, { ...item, name: 'Leipä', price: 2.2 }],
}

describe('fetchReceipts', () => {
  /** Jäljittelee palvelinta, jossa on `total` kuittia ja sivuraja `maxRows` */
  function server(total: number, maxRows: number, withCount = true) {
    const range = vi.fn(async (from: number, to: number) => ({
      data: Array.from({ length: Math.max(0, Math.min(to + 1, from + maxRows, total) - from) }, (_, i) => ({
        id: String(from + i),
      })),
      count: withCount ? total : null,
      error: null,
    }))
    const query = { select: () => query, order: () => query, range }
    db.from.mockReset().mockReturnValue(query)
    return range
  }

  it.each([
    { total: 0, maxRows: 1000, calls: 1 },
    { total: 1000, maxRows: 1000, calls: 1 },
    { total: 2500, maxRows: 1000, calls: 3 },
    { total: 1200, maxRows: 500, calls: 3 },
  ])('hakee kaikki $total kuittia sivurajalla $maxRows', async ({ total, maxRows, calls }) => {
    const range = server(total, maxRows)
    const rows = await fetchReceipts()
    expect(new Set(rows.map((r) => r.id)).size).toBe(total)
    expect(rows).toHaveLength(total)
    expect(range).toHaveBeenCalledTimes(calls)
  })

  it('toimii ilman kokonaismäärää', async () => {
    server(1500, 1000, false)
    expect(await fetchReceipts()).toHaveLength(1500)
  })

  it('välittää virheen', async () => {
    server(10, 1000).mockResolvedValue({ data: null as never, count: null, error: { message: 'katkos' } as never })
    await expect(fetchReceipts()).rejects.toThrow('katkos')
  })
})

describe('fetchSuggestions', () => {
  it('lukee kaupat yli 1000 rivin rajan ja enintään 2000 tuoteriviä', async () => {
    const rows = { receipts: 1500, receipt_items: 5000 }
    const fetched = { receipts: 0, receipt_items: 0 }
    db.from.mockReset().mockImplementation((table: keyof typeof rows) => {
      const query = {
        select: () => query,
        not: () => query,
        order: () => query,
        range: async (from: number, to: number) => {
          const data = Array.from({ length: Math.max(0, Math.min(to + 1, from + 1000, rows[table]) - from) }, (_, i) => ({
            store: `Kauppa ${from + i}`,
            name: `Tuote ${from + i}`,
            category_id: null,
          }))
          fetched[table] += data.length
          return { data, error: null, count: null }
        },
      }
      return query
    })
    const s = await fetchSuggestions()
    expect(s.stores).toHaveLength(1500)
    expect(s.products).toHaveLength(2000)
    expect(fetched.receipt_items).toBe(2000)
  })
})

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

describe('renameItems', () => {
  function update(error: { message: string } | null = null) {
    const inFilter = vi.fn(async () => ({ data: null, error }))
    const updateFn = vi.fn(() => ({ in: inFilter }))
    db.from.mockReset().mockReturnValue({ update: updateFn })
    return { updateFn, inFilter }
  }

  it('päivittää nimen annetuille riveille ja siistii nimen', async () => {
    const { updateFn, inFilter } = update()
    await renameItems(['a', 'b'], '  Pirkka   maito ')
    expect(db.from).toHaveBeenCalledWith('receipt_items')
    expect(updateFn).toHaveBeenCalledWith({ name: 'Pirkka maito' })
    expect(inFilter).toHaveBeenCalledWith('id', ['a', 'b'])
  })

  it('jakaa pitkän listan erillisiin kyselyihin, jottei osoite veny liian pitkäksi', async () => {
    const { inFilter } = update()
    await renameItems(Array.from({ length: 250 }, (_, i) => String(i)), 'Maito')
    expect(inFilter.mock.calls.map((c) => (c as unknown as [string, string[]])[1].length)).toEqual([100, 100, 50])
  })

  it('ei tee kyselyä ilman rivejä', async () => {
    update()
    await renameItems([], 'Maito')
    expect(db.from).not.toHaveBeenCalled()
  })

  it('hylkää tyhjän nimen ennen kyselyä', async () => {
    update()
    await expect(renameItems(['a'], '  ')).rejects.toThrow('nimi')
    expect(db.from).not.toHaveBeenCalled()
  })

  it('välittää tietokannan virheen', async () => {
    update({ message: 'katkos' })
    await expect(renameItems(['a'], 'Maito')).rejects.toThrow('katkos')
  })
})
