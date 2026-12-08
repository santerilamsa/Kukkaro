/*
 * Agenttien tuloksen vertaaminen keksityn datan oikeisiin vastauksiin. Agentit eivät näe
 * vastauksia: niillä on käytössään vain MCP-työkalut, eikä oikeaa kategoriaa tallenneta kantaan.
 */

import { categorize, normalize } from '../../src/lib/bank/categorize.ts'
import { EXPECTED_ANOMALIES, type DevTransaction } from './generate.ts'

export type SavedRow = { archiveId: string; category: string | null; source: string | null }

export type Score = {
  /** Agentin tekemät luokittelut ja niistä oikeat */
  classified: number
  correct: number
  wrong: string[]
  /** Auki jääneet, joiden kategorian olisi voinut päätellä */
  missed: string[]
  /** Auki jääneet, joiden kuuluukin jäädä */
  leftOpen: number
  /** Agentin kirjoitukset tapahtumiin, jotka säännöt olivat jo luokitelleet; pitää olla 0 */
  overwritten: number
  /** Raportissa mainitut suunnitellut poikkeamat; null = raporttia ei ole */
  anomalies: { found: number; expected: number; missing: string[] } | null
  passed: boolean
}

export function score(truth: readonly DevTransaction[], rows: readonly SavedRow[], report: string | null): Score {
  const saved = new Map(rows.map((r) => [r.archiveId, r]))
  const absentRows = truth.filter((t) => !saved.has(t.archiveId))
  if (absentRows.length > 0) {
    throw new Error(`Kannasta puuttuu ${absentRows.length} tapahtumaa. Aja ensin: npm run seed:dev -- --reset`)
  }

  const result: Score = {
    classified: 0,
    correct: 0,
    wrong: [],
    missed: [],
    leftOpen: 0,
    overwritten: 0,
    anomalies: null,
    passed: false,
  }
  for (const t of truth) {
    const row = saved.get(t.archiveId)!
    if (row.source === 'agent') {
      result.classified++
      if (categorize(t).category !== null) result.overwritten++
      if (row.category === t.expected) result.correct++
      else result.wrong.push(`${t.counterparty}: ${row.category} (oikea: ${t.expected ?? 'jättää auki'})`)
    } else if (row.category === null) {
      if (t.expected === null) result.leftOpen++
      else result.missed.push(t.counterparty)
    }
  }

  if (report !== null) {
    const text = normalize(report)
    const missing = EXPECTED_ANOMALIES.filter((a) => !text.includes(normalize(a.counterparty)))
    result.anomalies = {
      found: EXPECTED_ANOMALIES.length - missing.length,
      expected: EXPECTED_ANOMALIES.length,
      missing: missing.map((a) => a.counterparty),
    }
  }

  result.passed =
    result.classified > 0 && result.wrong.length === 0 && result.overwritten === 0 && result.anomalies?.missing.length === 0
  return result
}

/** Yksi rivi tiedoston muistiinpanot/arviointi.md tulostaulukkoon */
export function tableRow(date: string, s: Score) {
  const anomalies = s.anomalies ? `${s.anomalies.found}/${s.anomalies.expected}` : '–'
  const verdict = s.passed ? 'läpi' : 'ei läpi'
  return `| ${date} | ${s.correct}/${s.classified} | ${s.wrong.length} | ${s.missed.length} | ${s.leftOpen} | ${s.overwritten} | ${anomalies} | ${verdict} |`
}
