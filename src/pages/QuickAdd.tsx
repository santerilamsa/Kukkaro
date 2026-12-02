import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { QuantityStepper, StoreField, type Unit } from '../components/FormFields'
import {
  formatEur,
  parseAmount,
  parseDiscount,
  parseQuantity,
  quantityToInput,
  todayIso,
} from '../lib/format'
import {
  fetchCategories,
  fetchSuggestions,
  findProduct,
  saveReceipt,
  type Category,
  type Suggestions,
} from '../lib/receipts'
import { dateError, itemError } from '../lib/validate'

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Yksittäinen ostos ilman koko kuittia. Tallentuu yhden rivin kuittina,
 * joten se näkyy samalla tavalla kuukausiyhteenvedossa ja säästöissä.
 */
export default function QuickAdd() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<Category[]>([])
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null)
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unitKind, setUnitKind] = useState<Unit>('kpl')
  const [price, setPrice] = useState('')
  const [discount, setDiscount] = useState('')
  const [date, setDate] = useState(todayIso())
  const [store, setStore] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e: Error) => setError(`Tuoteryhmien haku epäonnistui: ${e.message}`))
    fetchSuggestions()
      .then(setSuggestions)
      .catch(() => setSuggestions({ stores: [], products: [] }))
  }, [])

  /** Tuttu tuote: täytetään viimeksi käytetty tuoteryhmä */
  function changeName(value: string) {
    setName(value)
    const known = findProduct(suggestions, value)
    if (known?.categoryId && !categoryId) setCategoryId(known.categoryId)
  }

  const qty = parseQuantity(quantity)
  const unit = parseAmount(price)
  const lineTotal = unit !== null && qty !== null ? round2(unit * qty) : null
  const parsedDiscount = parseDiscount(discount, lineTotal)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Kirjoita, mitä ostit.')
    if (qty === null) return setError('Tarkista määrä (esim. 2 tai 0,5).')
    if (unit === null || lineTotal === null) return setError('Tarkista hinta (esim. 4,99).')
    if (parsedDiscount === null) return setError('Tarkista alennus (esim. 1,50 tai 30 %).')
    const invalid =
      itemError(name.trim(), { quantity: qty, unitPrice: unit, lineTotal, discount: parsedDiscount.amount }) ??
      dateError(date, todayIso())
    if (invalid) return setError(invalid)

    setBusy(true)
    try {
      await saveReceipt({
        kind: 'single',
        store,
        purchased_on: date,
        items: [
          {
            name: name.trim(),
            category_id: categoryId || null,
            quantity: qty,
            price: lineTotal,
            discount_amount: parsedDiscount.amount,
            discount_percent: parsedDiscount.percent,
          },
        ],
      })
      navigate('/kuitit?nayta=yksittaiset', { state: { message: `${name.trim()} lisätty.` } })
    } catch (err) {
      setError(`Tallennus epäonnistui: ${(err as Error).message}`)
      setBusy(false)
    }
  }

  return (
    <section>
      <h1>Lisää yksittäinen ostos</h1>
      <p className="muted">
        Nopea kirjaus yhdelle ostokselle ilman koko kuittia. Näkyy yhteenvedoissa ja säästöissä
        kuten kuitit.
      </p>

      <form className="card quick-form" onSubmit={handleSubmit}>
        <label className="field quick-wide">
          <span>Mitä ostit?</span>
          <input
            list="product-suggestions"
            autoComplete="off"
            value={name}
            onChange={(e) => changeName(e.target.value)}
            placeholder="esim. Kahvi, bensa, lounas"
            autoFocus
          />
          <datalist id="product-suggestions">
            {suggestions?.products.map((p) => (
              <option key={p.name} value={p.name} />
            ))}
          </datalist>
        </label>

        <QuantityStepper value={quantity} onChange={setQuantity} unit={unitKind} onUnitChange={setUnitKind} />

        <label className="field">
          <span>Hinta €/{unitKind}</span>
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0,00"
            aria-invalid={price.trim() !== '' && (unit === null || unit < 0)}
          />
          {qty !== null && (qty !== 1 || unitKind === 'kg') && lineTotal !== null && (
            <small className="muted">
              {quantityToInput(qty)}
              {unitKind === 'kg' ? ' kg' : ''} × {formatEur(unit!)} = {formatEur(lineTotal)}
            </small>
          )}
        </label>

        <label className="field">
          <span>Alennus (valinnainen)</span>
          <input
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder="1,50 tai 30 %"
            aria-invalid={parsedDiscount === null}
          />
          {parsedDiscount && parsedDiscount.amount > 0 && (
            <small className="saved">Säästit {formatEur(parsedDiscount.amount)}</small>
          )}
        </label>

        <label className="field">
          <span>Tuoteryhmä</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Ei ryhmää</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field quick-wide">
          <span>Päivämäärä</span>
          <input type="date" required max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <div className="quick-wide">
          <StoreField
            value={store}
            onChange={setStore}
            stores={suggestions?.stores ?? []}
            label="Kauppa (valinnainen)"
          />
        </div>

        {error && (
          <p className="alert alert-error quick-wide" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions quick-wide">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Tallennetaan…' : 'Tallenna ostos'}
          </button>
        </div>
      </form>
    </section>
  )
}
