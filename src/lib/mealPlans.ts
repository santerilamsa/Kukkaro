import { check, db } from './db'

/** Agentin tallentama ateriasuunnitelma ja kauppalista (taulut meal_plans, meal_plan_meals, shopping_items) */
export type PlanStatus = 'luonnos' | 'hyvaksytty'

export type Meal = { id: string; position: number; name: string; description: string | null }

export type ShoppingItem = {
  id: string
  position: number
  name: string
  quantity: number
  unit: string | null
  /** Rivin hinta-arvio euroina; null = hintaa ei löytynyt ostohistoriasta */
  estPrice: number | null
  checked: boolean
}

export type MealPlan = {
  id: string
  createdAt: string
  title: string
  servings: number
  budget: number | null
  status: PlanStatus
  estimatedTotal: number
  unpricedCount: number
  note: string | null
  meals: Meal[]
  items: ShoppingItem[]
}

type Row = {
  id: string
  created_at: string
  title: string
  servings: number
  budget: number | null
  status: PlanStatus
  estimated_total: number
  unpriced_count: number
  note: string | null
  meal_plan_meals: Meal[]
  shopping_items: {
    id: string
    position: number
    name: string
    quantity: number
    unit: string | null
    est_price: number | null
    checked: boolean
  }[]
}

/** Näytettävien suunnitelmien enimmäismäärä */
const LIMIT = 50

const round2 = (n: number) => Math.round(n * 100) / 100

/** Suunnitelman rivistä sovelluksen muotoon; alirivit position-järjestykseen */
export function toPlan(r: Row): MealPlan {
  return {
    id: r.id,
    createdAt: r.created_at,
    title: r.title,
    servings: r.servings,
    // numeric-sarakkeet voivat tulla merkkijonoina
    budget: r.budget == null ? null : Number(r.budget),
    status: r.status,
    estimatedTotal: Number(r.estimated_total),
    unpricedCount: r.unpriced_count,
    note: r.note,
    meals: [...r.meal_plan_meals].sort((a, b) => a.position - b.position),
    items: r.shopping_items
      .map((i) => ({
        id: i.id,
        position: i.position,
        name: i.name,
        quantity: Number(i.quantity),
        unit: i.unit,
        estPrice: i.est_price == null ? null : Number(i.est_price),
        checked: i.checked,
      }))
      .sort((a, b) => a.position - b.position),
  }
}

/** Rivin hinta-arvio uudelle määrälle: vanha arvio skaalataan määrien suhteessa. Ei hintaa → ei hintaa. */
export function scalePrice(estPrice: number | null, oldQty: number, newQty: number): number | null {
  if (estPrice == null || !(oldQty > 0) || !(newQty > 0)) return estPrice
  return round2((estPrice * newQty) / oldQty)
}

/** Arvio yhteensä ja hinnattomien rivien määrä kauppalistasta (sama laskenta kuin palvelimella) */
export function planTotals(items: readonly Pick<ShoppingItem, 'estPrice'>[]) {
  return {
    estimatedTotal: round2(items.reduce((sum, i) => sum + (i.estPrice ?? 0), 0)),
    unpricedCount: items.filter((i) => i.estPrice == null).length,
  }
}

/** Paljonko arvio ylittää budjetin euroina; null = ei ylitä tai budjettia ei ole */
export function overBudget(plan: Pick<MealPlan, 'budget' | 'estimatedTotal'>): number | null {
  return plan.budget != null && plan.estimatedTotal > plan.budget ? round2(plan.estimatedTotal - plan.budget) : null
}

/** "2" tai "1,5" → luku; tyhjä, nolla, negatiivinen tai yli tietokannan rajan → null */
export function parseQuantity(input: string): number | null {
  const cleaned = input.replace(',', '.').trim()
  if (cleaned === '') return null
  const n = Number(cleaned)
  // numeric(10, 3): enintään 7 kokonaisosaa ja 3 desimaalia
  const rounded = Math.round(n * 1000) / 1000
  return Number.isFinite(n) && rounded > 0 && n < 1e7 ? rounded : null
}

/** Suunnitelmat uusin ensin */
export async function fetchMealPlans(): Promise<MealPlan[]> {
  const rows = check(
    await db()
      .from('meal_plans')
      .select(
        'id, created_at, title, servings, budget, status, estimated_total, unpriced_count, note, meal_plan_meals (id, position, name, description), shopping_items (id, position, name, quantity, unit, est_price, checked)',
      )
      .order('created_at', { ascending: false })
      .limit(LIMIT),
  ) as Row[]
  return rows.map(toPlan)
}

/** Hyväksyy luonnoksen; jo hyväksytty tai poistettu suunnitelma jää koskematta */
export async function approvePlan(id: string): Promise<void> {
  check(await db().from('meal_plans').update({ status: 'hyvaksytty' }).eq('id', id).eq('status', 'luonnos'))
}

/** Poistaa suunnitelman; ateriat ja kauppalista poistuvat sen mukana (on delete cascade) */
export async function deletePlan(id: string): Promise<void> {
  check(await db().from('meal_plans').delete().eq('id', id))
}

/** Tallentaa suunnitelman yhteissumman uudelleen laskettuna jäljelle jäävistä riveistä */
async function saveTotals(planId: string, items: readonly Pick<ShoppingItem, 'estPrice'>[]) {
  const { estimatedTotal, unpricedCount } = planTotals(items)
  check(
    await db()
      .from('meal_plans')
      .update({ estimated_total: estimatedTotal, unpriced_count: unpricedCount })
      .eq('id', planId)
      // Vain luonnosta muokataan
      .eq('status', 'luonnos'),
  )
}

/** Muuttaa luonnoksen rivin määrää; hinta-arvio ja summa lasketaan koodilla uudelleen */
export async function setItemQuantity(plan: MealPlan, itemId: string, quantity: number): Promise<void> {
  const item = plan.items.find((i) => i.id === itemId)
  if (!item) throw new Error('Riviä ei löytynyt')
  const estPrice = scalePrice(item.estPrice, item.quantity, quantity)
  check(
    await db().from('shopping_items').update({ quantity, est_price: estPrice }).eq('id', itemId),
  )
  await saveTotals(plan.id, plan.items.map((i) => (i.id === itemId ? { ...i, estPrice } : i)))
}

/** Poistaa rivin luonnoksen kauppalistalta ja laskee summan uudelleen */
export async function removeItem(plan: MealPlan, itemId: string): Promise<void> {
  check(await db().from('shopping_items').delete().eq('id', itemId))
  await saveTotals(plan.id, plan.items.filter((i) => i.id !== itemId))
}

/** Ruksaa kauppalistan rivin (tai poistaa ruksin) */
export async function setChecked(itemId: string, checked: boolean): Promise<void> {
  check(await db().from('shopping_items').update({ checked }).eq('id', itemId))
}
