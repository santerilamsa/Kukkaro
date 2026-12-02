import { ChevronLeft, ChevronRight } from 'lucide-react'
import { currentMonthKey, monthTitle, shiftMonth, type MonthKey } from '../lib/stats'

type Props = { month: MonthKey; onChange: (month: MonthKey) => void }

/** Edellinen / seuraava kuukausi; tulevaisuuteen ei voi siirtyä */
export default function MonthSwitch({ month, onChange }: Props) {
  return (
    <div className="month-switch">
      <button
        type="button"
        className="icon-btn"
        aria-label="Edellinen kuukausi"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft size={20} />
      </button>
      <span className="month-switch-label">{monthTitle(month)}</span>
      <button
        type="button"
        className="icon-btn"
        aria-label="Seuraava kuukausi"
        disabled={month >= currentMonthKey()}
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  )
}
