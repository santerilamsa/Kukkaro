import { useEffect, useState } from 'react'
import { formatEur } from '../lib/format'
import {
  approvePlan,
  deletePlan,
  fetchMealPlans,
  overBudget,
  parseQuantity,
  removeItem,
  setChecked,
  setItemQuantity,
  type MealPlan,
  type ShoppingItem,
} from '../lib/mealPlans'

/** Aikaleima paikallisen ajan päivämääräksi */
const day = (timestamp: string) => new Date(timestamp).toLocaleDateString('fi-FI')

/** Määrä ilman turhia nollia: 2 → "2", 1.5 → "1,5" */
const qty = (n: number) => String(n).replace('.', ',')

/** Määrän muokkauskenttä: tallentaa kentästä poistuttaessa tai Enterillä */
function QuantityInput({ item, disabled, onSave }: { item: ShoppingItem; disabled: boolean; onSave: (q: number) => void }) {
  const [text, setText] = useState(qty(item.quantity))
  const parsed = parseQuantity(text)

  function commit() {
    if (parsed === null) return setText(qty(item.quantity))
    if (parsed !== item.quantity) onSave(parsed)
    setText(qty(parsed))
  }

  return (
    <input
      className="plan-qty"
      inputMode="decimal"
      aria-label={`Määrä: ${item.name}`}
      aria-invalid={parsed === null}
      value={text}
      disabled={disabled}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}

function PlanCard({ plan, onChanged, onError }: { plan: MealPlan; onChanged: () => Promise<void>; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false)
  const draft = plan.status === 'luonnos'
  const over = overBudget(plan)

  /** Ajaa muutoksen ja hakee suunnitelmat uudelleen; virhe näytetään sivun yläreunassa */
  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await onChanged()
    } catch (e) {
      onError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function discard() {
    if (!window.confirm(`Poistetaanko suunnitelma ”${plan.title}”?\n\nAteriat ja kauppalista poistuvat, eikä poistoa voi perua.`)) return
    void run(() => deletePlan(plan.id))
  }

  const done = plan.items.filter((i) => i.checked).length

  return (
    <article className="card plan">
      <div className="plan-head">
        <div>
          <h2 className="plan-title">{plan.title}</h2>
          <div className="muted plan-meta">
            {day(plan.createdAt)} · {plan.servings} {plan.servings === 1 ? 'henkilö' : 'henkilöä'}
          </div>
        </div>
        <span className={`plan-status ${draft ? 'is-draft' : ''}`}>{draft ? 'Luonnos' : 'Hyväksytty'}</span>
      </div>

      {plan.note && <p className="plan-note">{plan.note}</p>}

      {plan.meals.length > 0 && (
        <>
          <h3 className="card-label">Ateriat</h3>
          <ol className="plan-meals">
            {plan.meals.map((m) => (
              <li key={m.id}>
                <strong>{m.name}</strong>
                {m.description && <div className="muted">{m.description}</div>}
              </li>
            ))}
          </ol>
        </>
      )}

      <h3 className="card-label">
        Kauppalista
        {!draft && plan.items.length > 0 && (
          <span className="badge">
            {done}/{plan.items.length}
          </span>
        )}
      </h3>
      {plan.items.length === 0 ? (
        <p className="muted">Kauppalista on tyhjä.</p>
      ) : (
        <ul className="plan-items">
          {plan.items.map((item) => (
            <li key={item.id} className={item.checked ? 'is-checked' : ''}>
              {draft ? (
                <>
                  <span className="plan-item-name">{item.name}</span>
                  <QuantityInput key={`${item.id}-${item.quantity}`} item={item} disabled={busy} onSave={(q) => void run(() => setItemQuantity(plan, item.id, q))} />
                  <span className="plan-unit">{item.unit ?? ''}</span>
                </>
              ) : (
                <label className="plan-check">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    disabled={busy}
                    onChange={(e) => void run(() => setChecked(item.id, e.target.checked))}
                  />
                  <span className="plan-item-name">
                    {item.name}
                    <span className="muted">
                      {' '}
                      {qty(item.quantity)} {item.unit ?? ''}
                    </span>
                  </span>
                </label>
              )}
              <span className="plan-price">{item.estPrice == null ? '–' : formatEur(item.estPrice)}</span>
              {draft && (
                <button
                  type="button"
                  className="btn btn-danger plan-remove"
                  aria-label={`Poista rivi: ${item.name}`}
                  disabled={busy}
                  onClick={() => void run(() => removeItem(plan, item.id))}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <dl className="plan-summary">
        <div>
          <dt>Arvio yhteensä</dt>
          <dd>{formatEur(plan.estimatedTotal)}</dd>
        </div>
        {plan.budget != null && (
          <div>
            <dt>Budjetti</dt>
            <dd>{formatEur(plan.budget)}</dd>
          </div>
        )}
      </dl>
      {over != null && (
        <p className="alert alert-info" role="status">
          Arvio ylittää budjetin {formatEur(over)}.
        </p>
      )}
      {plan.unpricedCount > 0 && (
        <p className="muted plan-unpriced">
          {plan.unpricedCount} rivillä ei ole hintaa, koska tuotetta ei ole ostettu aiemmin.
          Ne eivät ole mukana arviossa.
        </p>
      )}

      <div className="plan-actions">
        {draft && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run(() => approvePlan(plan.id))}>
            Hyväksy
          </button>
        )}
        <button type="button" className="btn btn-danger" disabled={busy} onClick={discard}>
          {draft ? 'Hylkää' : 'Poista'}
        </button>
      </div>
    </article>
  )
}

export default function MealPlans() {
  const [plans, setPlans] = useState<MealPlan[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setPlans(await fetchMealPlans())
  }

  useEffect(() => {
    let cancelled = false
    fetchMealPlans()
      .then((p) => !cancelled && setPlans(p))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  const drafts = plans?.filter((p) => p.status === 'luonnos') ?? []
  const approved = plans?.filter((p) => p.status === 'hyvaksytty') ?? []

  return (
    <section>
      <h1>Ateriasuunnitelmat</h1>

      {error && (
        <p className="alert alert-error" role="alert">
          Virhe: {error}
        </p>
      )}

      {!plans ? (
        !error && <p className="muted">Ladataan…</p>
      ) : plans.length === 0 ? (
        <div className="card empty">
          <p>Suunnitelmia ei vielä ole.</p>
          <p className="muted">Pyydä Claude Codessa: ”tee ateriasuunnitelma”. Agentti tallentaa ehdotuksen luonnoksena, jonka hyväksyt tässä.</p>
        </div>
      ) : (
        <>
          {drafts.length > 0 && <h2 className="plan-group">Luonnokset</h2>}
          {drafts.map((p) => (
            <PlanCard key={p.id} plan={p} onChanged={load} onError={setError} />
          ))}
          {approved.length > 0 && <h2 className="plan-group">Hyväksytyt</h2>}
          {approved.map((p) => (
            <PlanCard key={p.id} plan={p} onChanged={load} onError={setError} />
          ))}
        </>
      )}
    </section>
  )
}
