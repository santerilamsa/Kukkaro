import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  approvePlan,
  deletePlan,
  fetchMealPlans,
  overBudget,
  parseQuantity,
  planTotals,
  removeItem,
  scalePrice,
  setChecked,
  setItemQuantity,
  toPlan,
  type MealPlan,
} from './mealPlans'

const db = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock('./supabase', () => ({ supabase: db }))

/** Ketjutettava kysely, jonka kutsut kirjataan ja joka palauttaa annetun vastauksen */
function query(result: { data?: unknown; error?: { message: string } | null } = {}) {
  const calls: [string, unknown[]][] = []
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'update', 'delete', 'eq', 'order', 'limit']) {
    q[m] = (...args: unknown[]) => {
      calls.push([m, args])
      return q
    }
  }
  q.then = (resolve: (v: unknown) => unknown) => resolve({ data: result.data ?? null, error: result.error ?? null })
  return { q, calls }
}

const plan: MealPlan = {
  id: 'p1',
  createdAt: '2026-12-17T10:00:00Z',
  title: 'Viikko 51',
  servings: 2,
  budget: 40,
  status: 'luonnos',
  estimatedTotal: 12,
  unpricedCount: 1,
  note: null,
  meals: [],
  items: [
    { id: 'a', position: 0, name: 'Maito', quantity: 2, unit: 'kpl', estPrice: 4, checked: false },
    { id: 'b', position: 1, name: 'Leipä', quantity: 1, unit: null, estPrice: 8, checked: false },
    { id: 'c', position: 2, name: 'Mausteet', quantity: 1, unit: null, estPrice: null, checked: false },
  ],
}

beforeEach(() => db.from.mockReset())

describe('scalePrice', () => {
  it.each([
    { price: 4, from: 2, to: 3, expected: 6 },
    { price: 4, from: 2, to: 1, expected: 2 },
    { price: 1.99, from: 1, to: 3, expected: 5.97 },
    { price: 3.3, from: 3, to: 1, expected: 1.1 },
    { price: null, from: 1, to: 2, expected: null },
  ])('hinta $price, määrä $from → $to antaa $expected', ({ price, from, to, expected }) => {
    expect(scalePrice(price, from, to)).toBe(expected)
  })

  it('jättää hinnan ennalleen, jos määrä on virheellinen', () => {
    expect(scalePrice(4, 0, 2)).toBe(4)
    expect(scalePrice(4, 2, 0)).toBe(4)
  })
})

describe('planTotals', () => {
  it('laskee summan ja hinnattomat', () => {
    expect(planTotals(plan.items)).toEqual({ estimatedTotal: 12, unpricedCount: 1 })
  })
  it('tyhjä lista on nolla', () => {
    expect(planTotals([])).toEqual({ estimatedTotal: 0, unpricedCount: 0 })
  })
  it('välttää liukulukuvirheen', () => {
    expect(planTotals([{ estPrice: 0.1 }, { estPrice: 0.2 }]).estimatedTotal).toBe(0.3)
  })
})

describe('overBudget', () => {
  it('kertoo ylityksen', () => expect(overBudget({ budget: 10, estimatedTotal: 12.5 })).toBe(2.5))
  it('ei ylitä', () => expect(overBudget({ budget: 12, estimatedTotal: 12 })).toBeNull())
  it('ei budjettia', () => expect(overBudget({ budget: null, estimatedTotal: 99 })).toBeNull())
})

describe('parseQuantity', () => {
  it.each([
    ['2', 2],
    ['1,5', 1.5],
    [' 0.25 ', 0.25],
  ])('%s → %s', (input, expected) => {
    expect(parseQuantity(input)).toBe(expected)
  })
  // 0,0004 pyöristyy kolmeen desimaaliin nollaksi, jota tietokanta ei hyväksy
  it.each(['', '0', '-1', 'abc', '12345678', '0,0004'])('hylkää "%s"', (input) => {
    expect(parseQuantity(input)).toBeNull()
  })
})

describe('toPlan', () => {
  it('järjestää alirivit ja muuttaa numeric-merkkijonot luvuiksi', () => {
    const p = toPlan({
      id: 'x',
      created_at: 't',
      title: 'T',
      servings: 2,
      budget: '40.00' as never,
      status: 'luonnos',
      estimated_total: '12.50' as never,
      unpriced_count: 0,
      note: null,
      meal_plan_meals: [
        { id: 'm2', position: 1, name: 'B', description: null },
        { id: 'm1', position: 0, name: 'A', description: null },
      ],
      shopping_items: [
        { id: 'i2', position: 1, name: 'Y', quantity: '1.500' as never, unit: null, est_price: '3.00' as never, checked: false },
        { id: 'i1', position: 0, name: 'X', quantity: 2, unit: null, est_price: null, checked: true },
      ],
    })
    expect(p.meals.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(p.items.map((i) => i.id)).toEqual(['i1', 'i2'])
    expect(p.budget).toBe(40)
    expect(p.estimatedTotal).toBe(12.5)
    expect(p.items[1]).toMatchObject({ quantity: 1.5, estPrice: 3 })
  })
})

describe('haku ja muutokset', () => {
  it('fetchMealPlans hakee uusimmat ensin', async () => {
    const { q, calls } = query({ data: [] })
    db.from.mockReturnValue(q)
    expect(await fetchMealPlans()).toEqual([])
    expect(db.from).toHaveBeenCalledWith('meal_plans')
    expect(calls.find(([m]) => m === 'order')?.[1]).toEqual(['created_at', { ascending: false }])
  })

  it('välittää virheen', async () => {
    db.from.mockReturnValue(query({ error: { message: 'katkos' } }).q)
    await expect(fetchMealPlans()).rejects.toThrow('katkos')
  })

  it('approvePlan hyväksyy vain luonnoksen', async () => {
    const { q, calls } = query()
    db.from.mockReturnValue(q)
    await approvePlan('p1')
    expect(calls).toContainEqual(['update', [{ status: 'hyvaksytty' }]])
    expect(calls).toContainEqual(['eq', ['status', 'luonnos']])
  })

  it('deletePlan poistaa suunnitelman', async () => {
    const { q, calls } = query()
    db.from.mockReturnValue(q)
    await deletePlan('p1')
    expect(calls).toContainEqual(['delete', []])
    expect(calls).toContainEqual(['eq', ['id', 'p1']])
  })

  it('setItemQuantity skaalaa hinnan ja päivittää summan', async () => {
    const item = query()
    const total = query()
    db.from.mockImplementation((t: string) => (t === 'shopping_items' ? item.q : total.q))
    await setItemQuantity(plan, 'a', 3)
    expect(item.calls).toContainEqual(['update', [{ quantity: 3, est_price: 6 }]])
    // 6 + 8 = 14, yksi hinnaton jää
    expect(total.calls).toContainEqual(['update', [{ estimated_total: 14, unpriced_count: 1 }]])
  })

  it('setItemQuantity ei keksi hintaa hinnattomalle riville', async () => {
    const item = query()
    db.from.mockImplementation(() => item.q)
    await setItemQuantity(plan, 'c', 4)
    expect(item.calls).toContainEqual(['update', [{ quantity: 4, est_price: null }]])
  })

  it('setItemQuantity hylkää tuntemattoman rivin', async () => {
    await expect(setItemQuantity(plan, 'x', 1)).rejects.toThrow('Riviä ei löytynyt')
  })

  it('removeItem laskee summan jäljelle jääneistä', async () => {
    const item = query()
    const total = query()
    db.from.mockImplementation((t: string) => (t === 'shopping_items' ? item.q : total.q))
    await removeItem(plan, 'c')
    expect(item.calls).toContainEqual(['delete', []])
    expect(total.calls).toContainEqual(['update', [{ estimated_total: 12, unpriced_count: 0 }]])
  })

  it('setChecked ruksaa rivin', async () => {
    const { q, calls } = query()
    db.from.mockReturnValue(q)
    await setChecked('a', true)
    expect(calls).toContainEqual(['update', [{ checked: true }]])
    expect(calls).toContainEqual(['eq', ['id', 'a']])
  })
})
