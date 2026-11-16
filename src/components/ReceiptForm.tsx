import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { amountToInput, formatEur, parseAmount, parseDiscount, todayIso } from '../lib/format'
import { fetchCategories, type Category, type Receipt, type ReceiptInput } from '../lib/receipts'

type ItemDraft = {
  key: number
  name: string
  categoryId: string
  price: string
  discount: string
}

let nextKey = 1
const emptyItem = (): ItemDraft => ({ key: nextKey++, name: '', categoryId: '', price: '', discount: '' })

function draftFromReceipt(r: Receipt): ItemDraft[] {
  return r.receipt_items.map((i) => ({
    key: nextKey++,
    name: i.name,
    categoryId: i.category_id ?? '',
    price: amountToInput(Number(i.price)),
    discount:
      i.discount_percent != null
        ? `${String(Number(i.discount_percent)).replace('.', ',')} %`
        : Number(i.discount_amount) > 0
          ? amountToInput(Number(i.discount_amount))
          : '',
  }))
}

type Props = {
  initial?: Receipt
  submitLabel: string
  onSubmit: (input: ReceiptInput) => Promise<void>
}

export default function ReceiptForm({ initial, submitLabel, onSubmit }: Props) {
  const [categories, setCategories] = useState<Category[]>([])
  const [store, setStore] = useState(initial?.store ?? '')
  const [date, setDate] = useState(initial?.purchased_on ?? todayIso())
  const [items, setItems] = useState<ItemDraft[]>(() =>
    initial && initial.receipt_items.length > 0 ? draftFromReceipt(initial) : [emptyItem()],
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e: Error) => setError(`Tuoteryhmien haku epäonnistui: ${e.message}`))
  }, [])

  const update = (key: number, patch: Partial<ItemDraft>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)))

  // Rivien tulkinta: hinta ja alennus euroina, virheet rivikohtaisesti
  const parsed = items.map((i) => {
    const price = parseAmount(i.price)
    const discount = parseDiscount(i.discount, price)
    return { draft: i, price, discount }
  })
  const filled = parsed.filter((p) => p.draft.name.trim() || p.draft.price.trim())
  const total = filled.reduce((s, p) => s + (p.price ?? 0), 0)
  const saved = filled.reduce((s, p) => s + (p.discount?.amount ?? 0), 0)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (filled.length === 0) return setError('Lisää vähintään yksi tuote.')
    for (const p of filled) {
      const label = p.draft.name.trim() || 'Nimetön tuote'
      if (!p.draft.name.trim()) return setError('Jokaisella tuotteella pitää olla nimi.')
      if (p.price === null) return setError(`Tarkista hinta: ${label}`)
      if (p.discount === null) return setError(`Tarkista alennus: ${label} (esim. 1,50 tai 30 %)`)
    }

    setBusy(true)
    try {
      await onSubmit({
        store,
        purchased_on: date,
        items: filled.map((p) => ({
          name: p.draft.name.trim(),
          category_id: p.draft.categoryId || null,
          price: p.price!,
          discount_amount: p.discount!.amount,
          discount_percent: p.discount!.percent,
        })),
      })
    } catch (err) {
      setError(`Tallennus epäonnistui: ${(err as Error).message}`)
      setBusy(false)
    }
  }

  return (
    <form className="receipt-form" onSubmit={handleSubmit}>
      <div className="card form-grid">
        <label className="field">
          <span>Kauppa</span>
          <input
            value={store}
            onChange={(e) => setStore(e.target.value)}
            placeholder="esim. K-Market Keskusta"
          />
        </label>
        <label className="field">
          <span>Päivämäärä</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      <div className="card">
        <div className="card-label">Tuotteet</div>
        <div className="item-head" aria-hidden="true">
          <span>Tuote</span>
          <span>Tuoteryhmä</span>
          <span>Hinta €</span>
          <span>Alennus</span>
          <span />
        </div>

        <ul className="item-list">
          {parsed.map(({ draft, price, discount }, index) => (
            <li key={draft.key} className="item-row">
              <label className="field item-name">
                <span className="item-label">Tuote</span>
                <input
                  value={draft.name}
                  onChange={(e) => update(draft.key, { name: e.target.value })}
                  placeholder="esim. Jauheliha 400 g"
                  aria-label={`Tuote ${index + 1}`}
                />
              </label>
              <label className="field">
                <span className="item-label">Tuoteryhmä</span>
                <select
                  value={draft.categoryId}
                  onChange={(e) => update(draft.key, { categoryId: e.target.value })}
                >
                  <option value="">Ei ryhmää</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="item-label">Hinta €</span>
                <input
                  inputMode="decimal"
                  value={draft.price}
                  onChange={(e) => update(draft.key, { price: e.target.value })}
                  placeholder="0,00"
                  aria-invalid={draft.price.trim() !== '' && price === null}
                />
              </label>
              <label className="field">
                <span className="item-label">Alennus</span>
                <input
                  value={draft.discount}
                  onChange={(e) => update(draft.key, { discount: e.target.value })}
                  placeholder="1,50 tai 30 %"
                  aria-invalid={discount === null}
                />
                {discount && discount.percent !== null && (
                  <small className="muted">= {formatEur(discount.amount)}</small>
                )}
              </label>
              <button
                type="button"
                className="icon-btn item-remove"
                aria-label={`Poista tuote ${index + 1}`}
                onClick={() =>
                  setItems((list) => (list.length > 1 ? list.filter((i) => i.key !== draft.key) : [emptyItem()]))
                }
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>

        <button type="button" className="btn" onClick={() => setItems((l) => [...l, emptyItem()])}>
          <Plus size={18} /> Lisää tuote
        </button>
        <p className="hint muted">
          Hinta on kuitilla maksettu hinta. Alennuksen voi kirjoittaa euroina (1,50) tai prosentteina (30 %).
        </p>
      </div>

      <div className="card totals">
        <div>
          <div className="card-label">Yhteensä</div>
          <div className="total-value">{formatEur(total)}</div>
        </div>
        <div>
          <div className="card-label">Säästit</div>
          <div className="total-value saved">{formatEur(saved)}</div>
        </div>
      </div>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Tallennetaan…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
