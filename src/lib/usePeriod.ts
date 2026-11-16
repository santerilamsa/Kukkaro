import { useSearchParams } from 'react-router'
import { isPeriod, type Period } from './stats'

/** Aikaväli osoitteesta ?aika=month|year|all, oletuksena tämä kuu */
export function usePeriod(): [Period, (p: Period) => void] {
  const [params, setParams] = useSearchParams()
  const value = params.get('aika')
  const period: Period = isPeriod(value) ? value : 'month'
  return [period, (p) => setParams({ aika: p }, { replace: true })]
}
