import { findRecurring, monthlyTotal } from '../../src/lib/bank/recurring'
import type { BankData } from '../data'

export function toistuvatMaksut({ transactions, categories }: BankData) {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const found = findRecurring(transactions, categories)
  return {
    kuukaudessa: monthlyTotal(found),
    maksut: found.map((r) => ({
      saaja: r.counterparty,
      kategoria: r.categoryId ? (names.get(r.categoryId) ?? null) : null,
      summa: r.amount,
      edellinenSumma: r.previousAmount,
      kertoja: r.count,
      ensimmainen: r.firstDate,
      viimeisin: r.lastDate,
      voimassa: r.active,
    })),
  }
}
