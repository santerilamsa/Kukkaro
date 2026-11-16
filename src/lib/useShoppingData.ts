import { useEffect, useState } from 'react'
import { fetchCategories, fetchReceipts, type Category, type Receipt } from './receipts'

type State = {
  receipts: Receipt[] | null
  categories: Category[]
  error: string | null
}

/** Hakee kaikki ostokset ja tuoteryhmät yhteenvetosivuja varten. */
export function useShoppingData(): State {
  const [state, setState] = useState<State>({ receipts: null, categories: [], error: null })

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchReceipts(), fetchCategories()])
      .then(([receipts, categories]) => {
        if (!cancelled) setState({ receipts, categories, error: null })
      })
      .catch((e: Error) => {
        if (!cancelled) setState((s) => ({ ...s, error: e.message }))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
