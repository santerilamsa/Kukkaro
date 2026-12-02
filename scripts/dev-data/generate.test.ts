import { describe, expect, it } from 'vitest'
import type { SavedTransaction } from '../../src/lib/bank/bankData'
import { categorize, DEFAULT_CATEGORIES } from '../../src/lib/bank/categorize'
import { findRecurring } from '../../src/lib/bank/recurring'
import { EXPECTED_ANOMALIES, generateTransactions, LATEST_FROM } from './generate'
import { assertDevTarget, PRODUCTION_REF } from './target'

const transactions = generateTransactions()
const categories = DEFAULT_CATEGORIES.map((c) => ({ id: c.name, name: c.name, kind: c.kind }))

const saved: SavedTransaction[] = transactions.map((t) => ({
  id: t.archiveId,
  paidOn: t.paidOn,
  amount: t.amount,
  counterparty: t.counterparty,
  message: t.message,
  categoryId: categorize(t).category,
  importId: t.paidOn < LATEST_FROM ? 'historia' : 'uusin',
}))

describe('keksitty kehitysdata', () => {
  it('on joka ajolla sama ja tunnisteet ovat yksikäsitteisiä', () => {
    expect(generateTransactions()).toEqual(transactions)
    expect(new Set(transactions.map((t) => t.archiveId)).size).toBe(transactions.length)
    expect(transactions.every((t) => /^\d{18}$/.test(t.archiveId))).toBe(true)
  })

  it('sääntöluokittelu ei ole koskaan ristiriidassa oikean vastauksen kanssa', () => {
    const wrong = transactions.filter((t) => {
      const { category } = categorize(t)
      return category !== null && category !== t.expected
    })
    expect(wrong).toEqual([])
  })

  it('jättää luokittelijalle sekä pääteltäviä että mahdottomia tapauksia', () => {
    const open = transactions.filter((t) => categorize(t).category === null)
    expect(open.filter((t) => t.expected !== null).length).toBeGreaterThanOrEqual(15)
    expect(open.filter((t) => t.expected === null).length).toBeGreaterThanOrEqual(3)
  })

  it('sisältää suunnitellut toistuvat maksut ja kaksi tunnettua väärää osumaa', () => {
    const found = findRecurring(saved, categories).map((r) => r.counterparty).sort()
    const planned = ['ELISA OYJ', 'ESIMERKKIKODIT OY', 'KEKSITTY ENERGIA OY', 'NETFLIX.COM', 'PILVILEVY PRO', 'SPOTIFY']
    // Viikoittaisista ruokaostoksista löytyy sattumalta kuukauden välein samankokoisia
    const falsePositives = ['K-MARKET ESIMERKKI', 'PRISMA KEKSITTY']
    expect(found).toEqual([...planned, ...falsePositives].sort())
  })

  it('näyttää hinnanmuutoksen ja uuden tilauksen viimeisellä viikolla', () => {
    const recurring = new Map(findRecurring(saved, categories).map((r) => [r.counterparty, r]))
    expect(recurring.get('NETFLIX.COM')).toMatchObject({ amount: 15.99, previousAmount: 13.99 })
    expect(recurring.get('PILVILEVY PRO')).toMatchObject({ count: 3, lastDate: '2026-11-24', active: true })
  })

  it('sijoittaa jokaisen odotetun poikkeaman uusimpaan tiliotteeseen', () => {
    const latest = new Set(transactions.filter((t) => t.paidOn >= LATEST_FROM).map((t) => t.counterparty))
    for (const anomaly of EXPECTED_ANOMALIES) expect(latest).toContain(anomaly.counterparty)
  })
})

describe('kohdekannan tarkistus', () => {
  it('hyväksyy kehityskannan', () => {
    expect(assertDevTarget('https://abcdefgh.supabase.co')).toBe('https://abcdefgh.supabase.co')
  })

  it('torjuu tuotannon, puuttuvan ja täyttämättömän osoitteen', () => {
    expect(() => assertDevTarget(`https://${PRODUCTION_REF}.supabase.co`)).toThrow('tuotanto')
    expect(() => assertDevTarget(undefined)).toThrow('puuttuu')
    expect(() => assertDevTarget('https://xxxx.supabase.co')).toThrow('puuttuu')
  })
})
