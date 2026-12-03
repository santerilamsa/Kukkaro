import { describe, expect, it } from 'vitest'
import { EXPECTED_ANOMALIES, generateTransactions, LATEST_FROM } from '../../scripts/dev-data/generate'
import { categorize, DEFAULT_CATEGORIES } from '../../src/lib/bank/categorize'
import type { BankData } from '../data'
import { newTransactions } from '../newTransactions'
import { memoryReports, testData } from '../testData'
import { etsiPoikkeamat } from './etsiPoikkeamat'
import { tallennaRaportti, uudetTapahtumat } from './raportointi'

/** Sama aineisto kuin kehityskannassa; kategoriat joko säännöistä tai oikeista vastauksista */
function devData(classified: boolean): BankData {
  return {
    categories: DEFAULT_CATEGORIES.map((c) => ({ id: c.name, name: c.name, kind: c.kind })),
    imports: [
      { id: 'historia', importedAt: '2026-11-22T10:00:00Z' },
      { id: 'uusin', importedAt: '2026-11-30T10:00:00Z' },
    ],
    transactions: generateTransactions().map((t) => ({
      id: t.archiveId,
      paidOn: t.paidOn,
      amount: t.amount,
      counterparty: t.counterparty,
      message: null,
      type: t.type,
      categoryId: classified ? t.expected : categorize(t).category,
      importId: t.paidOn < LATEST_FROM ? 'historia' : 'uusin',
    })),
  }
}

describe('etsiPoikkeamat', () => {
  it.each([false, true])('löytää keksitystä datasta täsmälleen suunnitellut (luokiteltu: %s)', (classified) => {
    const found = etsiPoikkeamat(devData(classified), null).poikkeamat
    const types = {
      'uusi toistuva maksu': 'new-recurring',
      hinnanmuutos: 'price-change',
      'mahdollinen tuplaveloitus': 'duplicate',
      'iso kulu': 'large',
    }
    const actual = found.map((a) => `${types[a.tyyppi]} ${a.saaja}`).sort()
    expect(actual).toEqual(EXPECTED_ANOMALIES.map((a) => `${a.kind} ${a.counterparty}`).sort())
  })

  it('ei löydä mitään, kun kaikki on jo raportoitu', () => {
    expect(etsiPoikkeamat(devData(true), '2026-11-30T10:00:00Z')).toEqual({ uusiaTapahtumia: 0, poikkeamat: [] })
  })
})

describe('uudet tapahtumat ja raportin tallennus', () => {
  it('pitää ilman aiempaa raporttia uusina vain viimeisimmän tiliotteen', () => {
    const { latestImport, transactions } = newTransactions(devData(true), null)
    expect(latestImport?.id).toBe('uusin')
    expect(transactions.every((t) => t.paidOn >= LATEST_FROM)).toBe(true)
  })

  it('tallentaa raportin kerran, minkä jälkeen uutta ei ole', async () => {
    const data = devData(true)
    const reports = memoryReports()
    const before = await uudetTapahtumat(data, reports)
    const args = { viimeisin_tuonti: before.viimeisin_tuonti!, teksti: 'Raportti' }

    await expect(tallennaRaportti(data, reports, args)).resolves.toEqual({ tallennettu: true, uusia: before.loytyi })
    expect(await uudetTapahtumat(data, reports)).toMatchObject({ uutta: false, loytyi: 0, viimeisin_tuonti: null })
    await expect(tallennaRaportti(data, reports, args)).rejects.toThrow('jo raportoitu')
  })

  it('jättää raportin jälkeen tuodun tiliotteen seuraavaan kertaan', async () => {
    const data = devData(true)
    const reports = memoryReports()
    await tallennaRaportti(data, reports, { viimeisin_tuonti: 'historia', teksti: 'Vanha' })
    expect((await uudetTapahtumat(data, reports)).viimeisin_tuonti).toBe('uusin')
  })

  it('torjuu tuntemattoman tuonnin', async () => {
    await expect(tallennaRaportti(testData(), memoryReports(), { viimeisin_tuonti: 'x', teksti: 'a' })).rejects.toThrow(
      'ei löytynyt',
    )
  })
})
