import type { BankData, Transaction } from './data'

const tx = (id: string, paidOn: string, amount: number, counterparty: string, categoryId: string | null): Transaction => ({
  id,
  paidOn,
  amount,
  counterparty,
  // Viesti ei saa näkyä työkalujen vastauksissa
  message: 'salainen',
  type: 'KORTTIOSTO',
  categoryId,
  importId: 'tuonti',
})

/** Pieni keksitty aineisto työkalujen testeihin */
export const testData = (): BankData => ({
  categories: [
    { id: 'ruoka', name: 'Ruoka', kind: 'expense' },
    { id: 'tulot', name: 'Tulot', kind: 'income' },
  ],
  transactions: [
    tx('1', '2026-10-31', 2500, 'KEKSITTY TYÖNANTAJA OY', 'tulot'),
    tx('2', '2026-11-03', -20.1, 'PAYPAL *XQ7731', null),
    tx('3', '2026-11-02', -30.2, 'K-MARKET ESIMERKKI', 'ruoka'),
  ],
})
