import { describe, expect, it, vi } from 'vitest'
import { applyRule, deleteRule, saveRule, type SavedTransaction } from './bankData'
import { defaultKeyword, keywordFits, transactionsForRule } from './rules'

const db = vi.hoisted(() => ({ from: vi.fn() }))

vi.mock('../supabase', () => ({ supabase: db }))

const tx = (id: string, counterparty: string, message: string | null = null): SavedTransaction => ({
  id,
  counterparty,
  message,
  paidOn: '2026-11-01',
  amount: -1,
  categoryId: null,
  importId: 't',
})

const all = [tx('1', 'ABC KEMPELE'), tx('2', 'ABC Oulu'), tx('3', 'ABC KAUPPA OULU'), tx('4', 'ABCDE OY')]

describe('säännöt', () => {
  it('ehdottaa hakusanaksi saajan nimeä', () => {
    expect(defaultKeyword({ counterparty: 'K-Market  Esimerkki' })).toBe('K MARKET ESIMERKKI')
  })

  it('hyväksyy lyhennetyn hakusanan, joka osuu tapahtumaan', () => {
    expect(keywordFits('abc', all[0])).toBe(true)
    expect(keywordFits('prisma', all[0])).toBe(false)
    expect(keywordFits('a', tx('x', 'A OY'))).toBe(false)
  })

  it('koskee saman hakusanan tapahtumia mutta ei sanan osia', () => {
    expect(transactionsForRule(all, [], 'ABC', 'l').map((t) => t.id)).toEqual(['1', '2', '3'])
  })

  it('antaa tarkemman vanhan säännön voittaa', () => {
    expect(transactionsForRule(all, [{ keyword: 'abc kauppa' }], 'ABC', 'l').map((t) => t.id)).toEqual(['1', '2'])
  })

  it('ei vaihda käsin muuhun kategoriaan korjattua', () => {
    const list = [
      { ...all[0], categoryId: 'muu', manual: true },
      { ...all[1], categoryId: 'l', manual: true },
      { ...all[2], categoryId: 'muu' },
    ]
    expect(transactionsForRule(list, [], 'ABC', 'l').map((t) => t.id)).toEqual(['2', '3'])
  })

  it('korvaa saman hakusanan vanhan säännön', () => {
    expect(transactionsForRule(all, [{ keyword: 'abc' }], 'ABC', 'l')).toHaveLength(3)
  })
})

describe('sääntöjen tietokantakutsut', () => {
  const calls: unknown[][] = []
  function server(result: { data: unknown; error: { message: string } | null }) {
    calls.length = 0
    const query: Record<string, unknown> = { then: (resolve: (v: unknown) => void) => resolve(result) }
    for (const name of ['select', 'upsert', 'update', 'delete', 'eq', 'in', 'single']) {
      query[name] = (...args: unknown[]) => (calls.push([name, ...args]), query)
    }
    db.from.mockReset().mockReturnValue(query)
  }

  it('tallentaa tai korvaa säännön hakusanan perusteella', async () => {
    server({ data: { id: 'r', keyword: 'ABC', category_id: 'l' }, error: null })
    expect(await saveRule('ABC', 'l')).toEqual({ id: 'r', keyword: 'ABC', categoryId: 'l' })
    expect(calls).toContainEqual(['upsert', { keyword: 'ABC', category_id: 'l' }, { onConflict: 'user_id,keyword' }])
  })

  it('päivittää tapahtumat sadan erissä', async () => {
    server({ data: null, error: null })
    await applyRule(Array.from({ length: 250 }, (_, i) => String(i)), 'l')
    const batches = calls.filter((c) => c[0] === 'in').map((c) => (c[2] as string[]).length)
    expect(batches).toEqual([100, 100, 50])
    expect(calls).toContainEqual(['update', { category_id: 'l', category_source: 'own' }])
  })

  it('poistaa vain valitun säännön', async () => {
    server({ data: { id: 'r' }, error: null })
    await deleteRule('r')
    expect(calls).toContainEqual(['eq', 'id', 'r'])
  })

  it('välittää virheen', async () => {
    server({ data: null, error: { message: 'katkos' } })
    await expect(applyRule(['1'], 'l')).rejects.toThrow('katkos')
  })
})
