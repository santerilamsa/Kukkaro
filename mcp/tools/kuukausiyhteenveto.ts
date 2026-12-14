import { bankMonth, latestMonth } from '../../src/lib/bank/monthView'
import type { BankData } from '../data'
import { inputError } from '../errors'

export function kuukausiyhteenveto({ transactions, categories }: BankData, args: { kuukausi?: string }) {
  // Jos kuukautta ei anneta, käytetään uusinta
  const kuukausi = args.kuukausi ?? latestMonth(transactions)
  if (!kuukausi) throw inputError('Tapahtumia ei ole')

  // Valmis laskenta, sama jota sovellus käyttää
  const month = bankMonth(transactions, categories, kuukausi)

  return {
    kuukausi,
    menot: month.expenses,
    tulot: month.income,
    luokittelemattomia: month.uncategorized,
    kategoriat: month.categoryRows.map((rivi) => ({
      nimi: rivi.name,
      summa: rivi.spent,
      tapahtumia: rivi.items,
    })),
  }
}
