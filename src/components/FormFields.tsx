import { Minus, Plus } from 'lucide-react'
import { parseQuantity, quantityToInput } from '../lib/format'

type StoreFieldProps = {
  value: string
  onChange: (v: string) => void
  /** Aiemmin käytetyt kaupat, useimmin käytetty ensin */
  stores: string[]
  label?: string
}

/**
 * Kauppakenttä: aiemmat kaupat näkyvät napautettavina valintoina ja
 * kirjoittaessa ehdotuslistana. Uuden kaupan voi kirjoittaa vapaasti.
 */
export function StoreField({ value, onChange, stores, label = 'Kauppa' }: StoreFieldProps) {
  const quick = stores.slice(0, 8)
  const current = value.trim().toLocaleLowerCase('fi')

  return (
    <div className="field store-field">
      <label htmlFor="store-input">{label}</label>
      <input
        id="store-input"
        list="store-suggestions"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={stores.length ? 'Valitse alta tai kirjoita uusi' : 'esim. K-Market Keskusta'}
        autoComplete="off"
      />
      <datalist id="store-suggestions">
        {stores.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {quick.length > 0 && (
        <div className="chips" role="group" aria-label="Aiemmat kaupat">
          {quick.map((s) => {
            const selected = s.toLocaleLowerCase('fi') === current
            return (
              <button
                key={s}
                type="button"
                className={`chip ${selected ? 'is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() => onChange(selected ? '' : s)}
              >
                {s}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export type Unit = 'kpl' | 'kg'

type QuantityProps = {
  value: string
  onChange: (v: string) => void
  unit: Unit
  onUnitChange: (u: Unit) => void
  label?: string
}

/**
 * Määrä: kappaleet −/+ painikkeilla, tai kilot (esim. 1,432) suoraan kirjoittaen.
 * Yksikkö vaihdetaan kpl/kg-valitsimella; se vaikuttaa vain lomakkeen kenttiin.
 */
export function QuantityStepper({ value, onChange, unit, onUnitChange, label = 'Määrä' }: QuantityProps) {
  const n = parseQuantity(value)
  const step = (delta: number) => {
    const base = n ?? 1
    const next = Math.max(1, Math.round(base + delta))
    onChange(quantityToInput(next))
  }

  return (
    <div className="field">
      <span className="item-label">{label}</span>
      <div className="unit-toggle" role="group" aria-label="Yksikkö">
        {(['kpl', 'kg'] as const).map((u) => (
          <button
            key={u}
            type="button"
            className={`chip ${unit === u ? 'is-selected' : ''}`}
            aria-pressed={unit === u}
            onClick={() => onUnitChange(u)}
          >
            {u}
          </button>
        ))}
      </div>
      {unit === 'kg' ? (
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} (kg)`}
          aria-invalid={n === null}
          placeholder="esim. 1,432"
        />
      ) : (
        <div className="stepper">
          <button type="button" aria-label="Vähennä määrää" onClick={() => step(-1)} disabled={n !== null && n <= 1}>
            <Minus size={16} />
          </button>
          <input
            inputMode="decimal"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={label}
            aria-invalid={n === null}
            placeholder="1"
          />
          <button type="button" aria-label="Lisää määrää" onClick={() => step(1)}>
            <Plus size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
