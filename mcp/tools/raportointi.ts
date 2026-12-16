import type { BankData } from '../data'
import { newTransactions } from '../newTransactions'
import type { ReportStore } from '../reportStore'
import { present } from './format'
import { inputError } from '../errors'

export async function uudetTapahtumat(data: BankData, reports: ReportStore) {
  const previous = await reports.latest()
  const { latestImport, transactions } = newTransactions(data, previous?.raportoituAsti ?? null)
  return {
    uutta: transactions.length > 0,
    edellinenRaportti: previous?.luotu ?? null,
    /** Annetaan sellaisenaan työkalulle tallenna_raportti */
    viimeisin_tuonti: latestImport?.id ?? null,
    loytyi: transactions.length,
    summa: transactions.reduce((sum, t) => sum + Math.round(t.amount * 100), 0) / 100,
    tapahtumat: present(transactions, data.categories),
  }
}

export type TallennaRaporttiArgs = { viimeisin_tuonti: string; teksti: string }

/** Raportoidun rajan ja tapahtumamäärän laskee palvelin, ei malli */
export async function tallennaRaportti(data: BankData, reports: ReportStore, { viimeisin_tuonti, teksti }: TallennaRaporttiArgs) {
  const target = data.imports.find((i) => i.id === viimeisin_tuonti)
  if (!target) throw inputError('Tuontia ei löytynyt. Hae viimeisin_tuonti työkalulla uudet_tapahtumat.')
  const previous = await reports.latest()
  const until = Date.parse(target.importedAt)
  if (previous && until <= Date.parse(previous.raportoituAsti)) throw inputError('Tämä tiliote on jo raportoitu')

  const covered = data.imports.filter((i) => Date.parse(i.importedAt) <= until)
  const count = newTransactions({ ...data, imports: covered }, previous?.raportoituAsti ?? null).transactions.length
  if (count === 0) throw inputError('Uusia tapahtumia ei ole')
  await reports.save({ raportoituAsti: target.importedAt, uusia: count, teksti })
  return { tallennettu: true, uusia: count }
}
