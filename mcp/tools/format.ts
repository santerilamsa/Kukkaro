import type { BankData, Transaction } from '../data'

/** Tapahtumat mallille näytettävässä muodossa. Viestikenttää ei ole mukana. */
export function present(transactions: readonly Transaction[], categories: BankData['categories']) {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  return transactions.map((t) => ({
    id: t.id,
    paiva: t.paidOn,
    summa: t.amount,
    saaja: t.counterparty,
    tapahtumalaji: t.type,
    kategoria: t.categoryId ? (names.get(t.categoryId) ?? null) : null,
  }))
}
