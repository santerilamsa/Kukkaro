import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import {
  amountToInput,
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
  type Category,
  type Receipt,
  type ReceiptInput,
  type Suggestions,
} from '../lib/receipts'
import { dateError, itemError, totalError } from '../lib/validate'
import { QuantityStepper, StoreField, type Unit } from './FormFields'

type ItemDraft = {
  key: number
  name: string
  categoryId: string
  quantity: string
  /** kpl: hinta €/kpl; kg: hinta €/kg ja määrä kiloina (vain lomakkeen näkymä, ei tallenneta) */
  unit: Unit
  /** Yksikköhinta (maksettu): €/kpl tai €/kg */
  price: string
  /** Koko rivin alennus: euroina tai prosentteina */
  discount: string
  /**
   * Kuitin tarkka rivisumma (esim. "3 kpl 10,00 €"), jota kappalehinta 3,33 € ei
   * pysty esittämään. Käytetään, kunnes käyttäjä muuttaa hintaa tai määrää.
   */
  exactTotal?: number
}

let nextKey = 1
const emptyItem = (): ItemDraft => ({
  key: nextKey++,
  name: '',
  categoryId: '',
  quantity: '1',
  unit: 'kpl',
  price: '',
  discount: '',
})

function draftFromReceipt(r: Receipt): ItemDraft[] {
  return r.receipt_items.map((i) => {
    const qty = Number(i.quantity) > 0 ? Number(i.quantity) : 1
    return {
      key: nextKey++,
      name: i.name,
      categoryId: i.category_id ?? '',
      quantity: quantityToInput(qty),
      // Murtoluku (esim. 1,432) on lähes varmasti punnittu tuote
      unit: Number.isInteger(qty) ? 'kpl' : 'kg',
      price: amountToInput(Number(i.price) / qty),
      exactTotal: Number(i.price),
      discount:
        i.discount_percent != null
          ? `${String(Number(i.discount_percent)).replace('.', ',')} %`
          : Number(i.discount_amount) > 0
            ? amountToInput(Number(i.discount_amount))
            : '',
    }
  })
}

const round2 = (n: number) => Math.round(n * 100) / 100

type Props = {
  initial?: Receipt
  submitLabel: string
  onSubmit: (input: ReceiptInput) => Promise<void>
  /** Kertoo, onko käyttäjä muuttanut lomaketta sen avaamisen jälkeen */
  onDirtyChange?: (dirty: boolean) => void
}

export default function ReceiptForm({ initial, submitLabel, onSubmit, onDirtyChange }: Props) {
  const [categories, setCategories] = useState<Category[]>([])
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null)
  const [store, setStore] = useState(initial?.store ?? '')
  const [date, setDate] = useState(initial?.purchased_on ?? todayIso())
  const [items, setItems] = useState<ItemDraft[]>(() =>
    initial && initial.receipt_items.length > 0 ? draftFromReceipt(initial) : [emptyItem()],
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [opened] = useState(() => ({ store, date, items }))
  const dirty = store !== opened.store || date !== opened.date || items !== opened.items

  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e: Error) => setError(`Tuoteryhmien haku epäonnistui: ${e.message}`))
    // Ehdotukset ovat vain apu: virhe ei estä lomakkeen käyttöä
    fetchSuggestions()
      .then(setSuggestions)
      .catch(() => setSuggestions({ stores: [], products: [] }))
  }, [])

  const update = (key: number, patch: Partial<ItemDraft>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)))

  /** Tuttu tuote: täytetään viimeksi käytetty tuoteryhmä, jos sitä ei ole vielä valittu */
  const changeName = (draft: ItemDraft, name: string) => {
    const known = findProduct(suggestions, name)
    update(draft.key, {
      name,
      ...(known?.categoryId && !draft.categoryId ? { categoryId: known.categoryId } : {}),
    })
  }

  // Rivien tulkinta: rivin summa = määrä × kappalehinta, alennus koskee koko riviä
  const parsed = items.map((i) => {
    const quantity = parseQuantity(i.quantity)
    const unit = parseAmount(i.price)
    const computed = unit !== null && quantity !== null ? round2(unit * quantity) : null
    // Pyöristetty kappalehinta ei saa muuttaa kuitin rivisummaa (3 × 3,33 ≠ 10,00)
    const lineTotal =
      computed !== null && i.exactTotal !== undefined && Math.abs(computed - i.exactTotal) < 0.01 * (quantity ?? 1)
        ? i.exactTotal
        : computed
    const discount = parseDiscount(i.discount, lineTotal)
    return { draft: i, quantity, unit, lineTotal, discount }
  })
  const filled = parsed.filter((p) => p.draft.name.trim() || p.draft.price.trim())
  const total = filled.reduce((s, p) => s + (p.lineTotal ?? 0), 0)
  const saved = filled.reduce((s, p) => s + (p.discount?.amount ?? 0), 0)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (filled.length === 0) return setError('Lisää vähintään yksi tuote.')
    for (const p of filled) {
      const label = p.draft.name.trim() || 'Nimetön tuote'
      if (!p.draft.name.trim()) return setError('Jokaisella tuotteella pitää olla nimi.')
      if (p.quantity === null) return setError(`Tarkista määrä: ${label} (esim. 2 tai 0,5)`)
      if (p.unit === null) return setError(`Tarkista hinta: ${label}`)
      if (p.discount === null) return setError(`Tarkista alennus: ${label} (esim. 1,50 tai 30 %)`)
      const invalid = itemError(label, {
        quantity: p.quantity,
        unitPrice: p.unit,
        lineTotal: p.lineTotal!,
        discount: p.discount.amount,
      })
      if (invalid) return setError(invalid)
    }
    const invalid = dateError(date, todayIso()) ?? totalError(total)
    if (invalid) return setError(invalid)

    setBusy(true)
    try {
      await onSubmit({
        store,
        purchased_on: date,
        items: filled.map((p) => ({
          name: p.draft.name.trim(),
          category_id: p.draft.categoryId || null,
          quantity: p.quantity!,
          price: p.lineTotal!,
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
        <StoreField value={store} onChange={setStore} stores={suggestions?.stores ?? []} />
        <label className="field">
          <span>Päivämäärä</span>
          <input type="date" required max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      <div className="card">
        <div className="card-label">Tuotteet</div>
        <div className="item-head" aria-hidden="true">
          <span>Tuote</span>
          <span>Tuoteryhmä</span>
          <span>Määrä</span>
          <span>Hinta €/kpl tai €/kg</span>
          <span>Alennus</span>
          <span />
        </div>

        <datalist id="product-suggestions">
          {suggestions?.products.map((p) => (
            <option key={p.name} value={p.name} />
          ))}
        </datalist>

        <ul className="item-list">
          {parsed.map(({ draft, quantity, unit, lineTotal, discount }, index) => (
            <li key={draft.key} className="item-row">
              <label className="field item-name">
                <span className="item-label">Tuote</span>
                <input
                  list="product-suggestions"
                  autoComplete="off"
                  value={draft.name}
                  onChange={(e) => changeName(draft, e.target.value)}
                  placeholder="esim. Jauheliha 400 g"
                  aria-label={`Tuote ${index + 1}`}
                />
              </label>
              <label className="field item-category">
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
              <QuantityStepper
                unit={draft.unit}
                onUnitChange={(unit) => update(draft.key, { unit, exactTotal: undefined })}
                value={draft.quantity}
                onChange={(v) => update(draft.key, { quantity: v, exactTotal: undefined })}
              />
              <label className="field">
                <span className="item-label">Hinta €/{draft.unit}</span>
                <input
                  inputMode="decimal"
                  value={draft.price}
                  onChange={(e) => update(draft.key, { price: e.target.value, exactTotal: undefined })}
                  placeholder="0,00"
                  aria-invalid={draft.price.trim() !== '' && (unit === null || unit < 0)}
                />
                {quantity !== null && (quantity !== 1 || draft.unit === 'kg') && lineTotal !== null && (
                  <small className="muted">
                    {quantityToInput(quantity)}
                    {draft.unit === 'kg' ? ' kg' : ''} × {formatEur(unit!)} = {formatEur(lineTotal)}
                  </small>
                )}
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
          Valitse tuotteelle kpl tai kg. Kappaletuotteessa hinta on yhden kappaleen hinta ja määrä
          kappaleita. Punnitussa tuotteessa (esim. banaani) hinta on kilohinta ja määrä kilot, esim.
          1,432. Alennus koskee koko riviä: euroina (1,50) tai prosentteina (30 %).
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
