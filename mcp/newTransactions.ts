/*
 * "Uudet" tapahtumat ovat edellisen raportin jälkeen tuoduilta tiliotteilta. Jos raporttia ei
 * vielä ole, uusia ovat viimeisimmän tiliotteen tapahtumat, jottei koko historia näytä uudelta.
 */

import type { BankData, Transaction } from './data'

export type NewTransactions = {
  /** Uusin mukana oleva tuonti; null = ei uutta */
  latestImport: BankData['imports'][number] | null
  transactions: Transaction[]
}

export function newTransactions({ imports, transactions }: BankData, reportedUntil: string | null): NewTransactions {
  const oldestFirst = [...imports].sort((a, b) => Date.parse(a.importedAt) - Date.parse(b.importedAt))
  const fresh = reportedUntil
    ? oldestFirst.filter((i) => Date.parse(i.importedAt) > Date.parse(reportedUntil))
    : oldestFirst.slice(-1)
  const ids = new Set(fresh.map((i) => i.id))
  return {
    latestImport: fresh.at(-1) ?? null,
    transactions: transactions.filter((t) => ids.has(t.importId)).sort((a, b) => b.paidOn.localeCompare(a.paidOn)),
  }
}
