import { useCallback, useEffect, useState } from 'react'
import { fetchCategories, fetchReceipts, type Category, type Receipt } from './receipts'

type State = {
  receipts: Receipt[] | null
  categories: Category[]
  error: string | null
  /** Hakee tiedot uudelleen, esim. nimen vaihdon jälkeen */
  reload: () => void
}

/** Hakee kaikki ostokset ja tuoteryhmät yhteenvetosivuja varten. */
export function useShoppingData(): State {
  const [data, setData] = useState<Omit<State, 'reload'>>({ receipts: null, categories: [], error: null })
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchReceipts(), fetchCategories()])
      .then(([receipts, categories]) => {
        if (!cancelled) setData({ receipts, categories, error: null })
      })
      .catch((e: Error) => {
        if (!cancelled) setData((s) => ({ ...s, error: e.message }))
      })
    return () => {
      cancelled = true
    }
  }, [version])

  return { ...data, reload }
}
