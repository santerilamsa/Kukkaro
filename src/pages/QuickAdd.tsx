import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { formatEur, parseAmount, parseDiscount, todayIso } from '../lib/format'
import { fetchCategories, saveReceipt, type Category } from '../lib/receipts'

/**
 * Yksittäinen ostos ilman koko kuittia. Tallentuu yhden rivin kuittina,
 * joten se näkyy samalla tavalla kuukausiyhteenvedossa ja säästöissä.
 */
export default function QuickAdd() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<Category[]>([])
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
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
  }, [])

  const parsedPrice = parseAmount(price)
  const parsedDiscount = parseDiscount(discount, parsedPrice)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Kirjoita, mitä ostit.')
    if (parsedPrice === null) return setError('Tarkista hinta (esim. 4,99).')
    if (parsedDiscount === null) return setError('Tarkista alennus (esim. 1,50 tai 30 %).')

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
            price: parsedPrice,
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
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="esim. Kahvi, bensa, lounas"
            autoFocus
          />
        </label>

        <label className="field">
          <span>Hinta €</span>
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0,00"
            aria-invalid={price.trim() !== '' && parsedPrice === null}
          />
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

        <label className="field">
          <span>Päivämäärä</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label className="field quick-wide">
          <span>Kauppa (valinnainen)</span>
          <input value={store} onChange={(e) => setStore(e.target.value)} placeholder="esim. Prisma" />
        </label>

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
