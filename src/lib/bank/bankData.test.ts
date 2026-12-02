import { beforeEach, describe, expect, it, vi } from 'vitest'
import migration from '../../../supabase/migrations/20261202120000_bank.sql?raw'
import { importTransactions, type CategorizedTransaction, type SpendingCategory } from './bankData'
import { DEFAULT_CATEGORIES } from './categorize'

const db = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('../supabase', () => ({ supabase: db }))

const categories: SpendingCategory[] = [{ id: 'ruoka-id', name: 'Ruoka', kind: 'expense' }]

const tx: CategorizedTransaction = {
  bookedOn: '2026-12-02',
  paidOn: '2026-12-01',
  amount: -4.18,
  counterparty: 'K MARKET ESIMERKKI',
  message: null,
  type: 'KORTTIOSTO',
  archiveId: '261202390000000001',
  bank: 'spankki',
  category: 'Ruoka',
  source: 'builtin',
}

describe('importTransactions', () => {
  beforeEach(() => {
    db.rpc.mockReset().mockResolvedValue({ data: { added: 1, skipped: 0 }, error: null })
  })

  it('lähettää tapahtumat tietokantafunktiolle', async () => {
    expect(await importTransactions([tx], categories)).toEqual({ added: 1, skipped: 0 })
    expect(db.rpc).toHaveBeenCalledWith('import_bank_transactions', {
      p_bank: 'spankki',
      p_rows: [
        {
          archive_id: '261202390000000001',
          booked_on: '2026-12-02',
          paid_on: '2026-12-01',
          amount: -4.18,
          counterparty: 'K MARKET ESIMERKKI',
          message: null,
          tx_type: 'KORTTIOSTO',
          category_id: 'ruoka-id',
          category_source: 'builtin',
        },
      ],
    })
  })

  it('jättää tuntemattoman kategorian luokittelematta', async () => {
    await importTransactions([{ ...tx, category: 'Ei ole' }], categories)
    expect(db.rpc.mock.calls[0][1].p_rows[0]).toMatchObject({ category_id: null, category_source: null })
  })

  it('ei kutsu tietokantaa tyhjällä listalla', async () => {
    expect(await importTransactions([], categories)).toEqual({ added: 0, skipped: 0 })
    expect(db.rpc).not.toHaveBeenCalled()
  })

  it('välittää virheen', async () => {
    db.rpc.mockResolvedValue({ data: null, error: { message: 'katkos' } })
    await expect(importTransactions([tx], categories)).rejects.toThrow('katkos')
  })
})

describe('migraatio', () => {
  it('lisää samat oletuskategoriat kuin luokittelija käyttää', () => {
    const inserted = [...migration.matchAll(/\(null, '([^']+)', '(\w+)'\)/g)].map((m) => ({ name: m[1], kind: m[2] }))
    expect(inserted).toEqual(DEFAULT_CATEGORIES.map((c) => ({ ...c })))
  })
})
