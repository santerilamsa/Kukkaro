import type { BankData } from '../data'
import { present } from './format'
import { inputError } from '../errors'

export type HaeTapahtumatArgs = {
  alku?: string
  loppu?: string
  kategoria?: string
  luokittelematon?: boolean
  raja?: number
}

export const OLETUSRAJA = 100

/** Tilitapahtumat rajattuina, uusin ensin. Summat lasketaan täällä, ettei mallin tarvitse laskea. */
export function haeTapahtumat({ transactions, categories }: BankData, args: HaeTapahtumatArgs) {
  const { alku, loppu, kategoria, luokittelematon, raja = OLETUSRAJA } = args
  if (alku && loppu && alku > loppu) throw inputError('alku ei voi olla loppua myöhempi')
  if (kategoria && luokittelematon) throw inputError('Anna joko kategoria tai luokittelematon, ei molempia')

  let categoryId: string | undefined
  if (kategoria) {
    const wanted = kategoria.toLocaleLowerCase('fi')
    categoryId = categories.find((c) => c.name.toLocaleLowerCase('fi') === wanted)?.id
    if (!categoryId) {
      throw inputError(`Tuntematon kategoria "${kategoria}". Vaihtoehdot: ${categories.map((c) => c.name).join(', ')}`)
    }
  }

  const found = transactions
    .filter(
      (t) =>
        (!alku || t.paidOn >= alku) &&
        (!loppu || t.paidOn <= loppu) &&
        (!categoryId || t.categoryId === categoryId) &&
        (!luokittelematon || t.categoryId === null),
    )
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn))

  return {
    loytyi: found.length,
    naytetaan: Math.min(found.length, raja),
    /** Kaikkien löytyneiden summa, myös niiden joita raja ei näytä. Negatiivinen = menoa. */
    summa: found.reduce((sum, t) => sum + Math.round(t.amount * 100), 0) / 100,
    tapahtumat: present(found.slice(0, raja), categories),
  }
}
