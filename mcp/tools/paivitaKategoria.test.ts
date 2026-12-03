import { describe, expect, it } from 'vitest'
import { groupRuns } from '../agentStore'
import { memoryStore, testData } from '../testData'
import { paivitaKategoria } from './paivitaKategoria'

const run = (tapahtuma_id: string, kategoria: string) => {
  const data = testData()
  const store = memoryStore(data)
  return { data, result: paivitaKategoria(data, store, 'ajo-1', { tapahtuma_id, kategoria }) }
}

describe('paivitaKategoria', () => {
  it('luokittelee luokittelemattoman ja kertoo ajon tunnisteen', async () => {
    const { data, result } = run('2', 'ruoka')
    await expect(result).resolves.toEqual({ ajo_id: 'ajo-1', saaja: 'PAYPAL *XQ7731', summa: -20.1, kategoria: 'Ruoka' })
    expect(data.transactions.find((t) => t.id === '2')?.categoryId).toBe('ruoka')
  })

  it.each([
    ['3', 'Ruoka', 'jo kategoria'],
    ['999', 'Ruoka', 'ei löytynyt'],
    ['2', 'Lelut', 'Tuntematon kategoria'],
    ['2', 'Omat siirrot', 'käyttäjän päätös'],
    ['2', 'Tulot', 'tuloksi'],
  ])('torjuu: tapahtuma %s, kategoria %s', async (id, category, message) => {
    const { data, result } = run(id, category)
    await expect(result).rejects.toThrow(message)
    expect(data.transactions).toEqual(testData().transactions)
  })

  it('kertoo, jos tapahtuma ehdittiin luokitella välissä', async () => {
    const stale = testData()
    const current = testData()
    current.transactions[1].categoryId = 'ruoka'
    await expect(
      paivitaKategoria(stale, memoryStore(current), 'ajo-1', { tapahtuma_id: '2', kategoria: 'Ruoka' }),
    ).rejects.toThrow('ehdittiin')
  })
})

describe('groupRuns', () => {
  it('laskee muutokset ajoittain, uusin ajo ensin', () => {
    expect(
      groupRuns([
        { agent_run_id: 'vanha', agent_changed_at: '2026-12-01T08:00:00Z' },
        { agent_run_id: 'uusi', agent_changed_at: '2026-12-03T08:00:00Z' },
        { agent_run_id: 'vanha', agent_changed_at: '2026-12-01T09:00:00Z' },
      ]),
    ).toEqual([
      { ajo_id: 'uusi', muutoksia: 1, viimeisin: '2026-12-03T08:00:00Z' },
      { ajo_id: 'vanha', muutoksia: 2, viimeisin: '2026-12-01T09:00:00Z' },
    ])
  })
})
