import { purchaseHistory } from '../../src/lib/purchaseHistory'
import { budgetStatus, monthKeyOf, nameKey, receiptsInMonth, totalsOf } from '../../src/lib/stats'
import { inputError } from '../errors'
import type { ShoppingData } from '../shoppingData'

export type HaeOstohistoriaArgs = {
  vain_viikoittaiset?: boolean
  ryhma?: string
  haku?: string
  raja?: number
}

export const OLETUSTUOTTEET = 50

/** Mitä ostetaan, kuinka usein ja millä hinnalla. Luvut lasketaan src/lib-kansiossa. */
export function haeOstohistoria({ receipts, categories }: ShoppingData, args: HaeOstohistoriaArgs, today: string) {
  const { vain_viikoittaiset, ryhma, haku, raja = OLETUSTUOTTEET } = args
  let categoryId: string | undefined
  if (ryhma) {
    categoryId = categories.find((c) => nameKey(c.name) === nameKey(ryhma))?.id
    if (!categoryId) {
      throw inputError(`Tuntematon tuoteryhmä "${ryhma}". Vaihtoehdot: ${categories.map((c) => c.name).join(', ')}`)
    }
  }

  const names = new Map(categories.map((c) => [c.id, c.name]))
  const found = purchaseHistory(receipts, today).filter(
    (p) =>
      (!vain_viikoittaiset || p.weekly) &&
      (!categoryId || p.categoryId === categoryId) &&
      (!haku || p.key.includes(nameKey(haku))),
  )
  const dates = receipts.map((r) => r.purchased_on).sort()

  return {
    /** Kuinka paljon dataa luvut perustuvat: muutaman kuitin perusteella ei voi päätellä rytmiä */
    kuitteja: receipts.length,
    ajalta: dates.length ? { alku: dates[0], loppu: dates[dates.length - 1] } : null,
    ...(!receipts.length && {
      huom: 'Kuitteja ei näy. Jos käytössä on lukijatili, tarkista, että migraatio mcp_reader_shopping on ajettu.',
    }),
    loytyi: found.length,
    tuotteet: found.slice(0, raja).map((p) => ({
      nimi: p.name,
      ryhma: p.categoryId ? (names.get(p.categoryId) ?? null) : null,
      ostokertoja: p.times,
      viimeksi: p.lastDate,
      vali_paivina: p.intervalDays,
      tyypillinen_maara: p.typicalQuantity,
      hinta_arvio: p.estimatedPrice,
      viikoittainen: p.weekly,
    })),
  }
}

/** Kuluvan kuun budjetti ja kuiteista käytetty summa, sama laskenta kuin sovelluksessa */
export function haeBudjetti({ receipts, budget }: ShoppingData, today: string) {
  const month = monthKeyOf(today)
  const { spent } = totalsOf(receiptsInMonth(receipts, month))
  if (budget === null) return { kuukausi: month, budjetti: null, kaytetty: spent }
  const s = budgetStatus(budget, spent, month, today)
  return {
    kuukausi: month,
    budjetti: budget,
    kaytetty: spent,
    jaljella: s.remaining,
    paivia_jaljella: s.daysLeft,
    per_paiva: s.perDay,
  }
}
