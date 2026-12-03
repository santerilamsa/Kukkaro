import type { AgentStore } from './agentStore'
import type { BankData, Transaction } from './data'
import type { Report, ReportStore } from './reportStore'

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
    { id: 'siirrot', name: 'Omat siirrot', kind: 'transfer' },
  ],
  imports: [{ id: 'tuonti', importedAt: '2026-11-04T10:00:00Z' }],
  transactions: [
    tx('1', '2026-10-31', 2500, 'KEKSITTY TYÖNANTAJA OY', 'tulot'),
    tx('2', '2026-11-03', -20.1, 'PAYPAL *XQ7731', null),
    tx('3', '2026-11-02', -30.2, 'K-MARKET ESIMERKKI', 'ruoka'),
  ],
})

/** Muistissa toimiva vastine tietokantakirjoituksille: samat ehdot kuin supabaseAgentStore-kyselyissä */
export function memoryStore(data: BankData): AgentStore {
  const changes = new Map<string, string>() // tapahtuma → ajo
  return {
    async categorize(transactionId, categoryId, runId) {
      const t = data.transactions.find((t) => t.id === transactionId)
      if (!t || t.categoryId !== null) return false
      t.categoryId = categoryId
      changes.set(t.id, runId)
      return true
    },
    async revert(runId) {
      let count = 0
      for (const t of data.transactions) {
        if (changes.get(t.id) !== runId || t.manual) continue
        t.categoryId = null
        changes.delete(t.id)
        count++
      }
      return count
    },
    async runs() {
      return [...new Set(changes.values())].map((id) => ({
        ajo_id: id,
        muutoksia: [...changes.values()].filter((v) => v === id).length,
        viimeisin: '2026-12-03T08:00:00Z',
      }))
    },
  }
}

export function memoryReports(): ReportStore {
  const saved: Report[] = []
  return {
    latest: async () => saved.at(-1) ?? null,
    save: async (report) => void saved.push({ ...report, luotu: '2026-12-07T08:00:00Z' }),
  }
}
