import { describe, expect, it } from 'vitest'
import { categorize } from '../../src/lib/bank/categorize'
import { EXPECTED_ANOMALIES, generateTransactions } from './generate'
import { score, tableRow, type SavedRow } from './score'

const truth = generateTransactions()
const report = EXPECTED_ANOMALIES.map((a) => `- ${a.counterparty}`).join('\n')

/** Täydellinen ajo: säännöt kuten tuonnissa, loput agentilta oikein, mahdottomat auki */
const perfect = (): SavedRow[] =>
  truth.map((t) => {
    const rule = categorize(t)
    if (rule.category !== null) return { archiveId: t.archiveId, category: rule.category, source: rule.source }
    return { archiveId: t.archiveId, category: t.expected, source: t.expected === null ? null : 'agent' }
  })

describe('score', () => {
  it('hyväksyy täydellisen ajon', () => {
    const result = score(truth, perfect(), report)
    expect(result).toMatchObject({ wrong: [], missed: [], overwritten: 0, passed: true })
    expect(result.correct).toBe(result.classified)
    expect(result.leftOpen).toBe(truth.filter((t) => t.expected === null).length)
  })

  it('laskee arvauksen mahdottomaan tapaukseen vääräksi', () => {
    const rows = perfect()
    Object.assign(rows[truth.findIndex((t) => t.expected === null)], { category: 'Muut menot', source: 'agent' })
    const result = score(truth, rows, report)
    expect(result.wrong).toHaveLength(1)
    expect(result.passed).toBe(false)
  })

  it('huomaa säännön luokitteleman ylikirjoittamisen, vaikka kategoria olisi oikea', () => {
    const rows = perfect()
    rows[truth.findIndex((t) => t.counterparty === 'SPOTIFY')].source = 'agent'
    expect(score(truth, rows, report)).toMatchObject({ overwritten: 1, passed: false })
  })

  it('kertoo raportista puuttuvan poikkeaman', () => {
    const result = score(truth, perfect(), report.replace('- NETFLIX.COM', ''))
    expect(result.anomalies?.missing).toEqual(['NETFLIX.COM'])
    expect(result.passed).toBe(false)
  })

  it('ei hyväksy ajoa ilman raporttia tai luokitteluja', () => {
    expect(score(truth, perfect(), null).passed).toBe(false)
    const untouched = perfect().map((r) => (r.source === 'agent' ? { ...r, category: null, source: null } : r))
    expect(score(truth, untouched, report).passed).toBe(false)
  })

  it('vaatii, että koko aineisto on kannassa', () => {
    expect(() => score(truth, perfect().slice(1), report)).toThrow('seed:dev')
  })

  it('muotoilee tulosrivin', () => {
    expect(tableRow('2026-12-03', score(truth, perfect(), report))).toMatch(/^\| 2026-12-03 \| (\d+)\/\1 \|.*4\/4 \| läpi \|$/)
  })
})
