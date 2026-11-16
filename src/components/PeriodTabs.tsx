import { periods, type Period } from '../lib/stats'

/** Aikavälin valinta: tämä kuu / tämä vuosi / kaikki */
export default function PeriodTabs({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="tabs" role="tablist" aria-label="Aikaväli">
      {periods.map((p) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          aria-selected={p.id === value}
          className={`tab ${p.id === value ? 'is-active' : ''}`}
          onClick={() => onChange(p.id)}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
