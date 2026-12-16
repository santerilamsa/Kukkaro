import type { AgentStore } from '../agentStore'
import type { BankData } from '../data'
import { inputError } from '../errors'

export type PaivitaKategoriaArgs = { tapahtuma_id: string; kategoria: string }

/** Luokittelee yhden luokittelemattoman tapahtuman. Säännöt valvotaan täällä, ei pelkästään agentin ohjeissa. */
export async function paivitaKategoria(
  { transactions, categories }: BankData,
  store: AgentStore,
  runId: string,
  { tapahtuma_id, kategoria }: PaivitaKategoriaArgs,
) {
  const transaction = transactions.find((t) => t.id === tapahtuma_id)
  if (!transaction) throw inputError('Tapahtumaa ei löytynyt')
  if (transaction.categoryId !== null) {
    throw inputError('Tapahtumalla on jo kategoria. Vain luokittelemattomia saa muuttaa.')
  }

  const wanted = kategoria.toLocaleLowerCase('fi')
  const category = categories.find((c) => c.name.toLocaleLowerCase('fi') === wanted)
  if (!category) {
    throw inputError(`Tuntematon kategoria "${kategoria}". Vaihtoehdot: ${categories.map((c) => c.name).join(', ')}`)
  }
  // Siirto poistaisi rahan sekä menoista että tuloista, joten sen päättää vain käyttäjä
  if (category.kind === 'transfer') throw inputError('Omaksi siirroksi merkitseminen on vain käyttäjän päätös')
  if (category.kind === 'income' && transaction.amount < 0) {
    throw inputError('Lähtevää rahaa ei voi merkitä tuloksi')
  }

  if (!(await store.categorize(transaction.id, category.id, runId))) {
    throw inputError('Tapahtumaa ei muutettu: se ehdittiin jo luokitella')
  }
  return { ajo_id: runId, saaja: transaction.counterparty, summa: transaction.amount, kategoria: category.name }
}
