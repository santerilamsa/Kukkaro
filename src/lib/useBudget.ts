import { useEffect, useState } from 'react'
import { fetchMonthlyBudget } from './receipts'

/**
 * Kuukausibudjetti (null = ei käytössä). Virhe (esim. tietokantaa ei ole vielä
 * päivitetty) tulkitaan "ei budjettia", jotta muu sovellus toimii normaalisti.
 */
export function useBudget(): number | null {
  const [budget, setBudget] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    fetchMonthlyBudget()
      .then((b) => !cancelled && setBudget(b))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  return budget
}
