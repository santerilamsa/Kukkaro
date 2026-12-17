/*
 * Ateriasuunnitelmien tallennus. Lukijatili saa tietokannan sääntöjen mukaan lisätä vain luonnoksia,
 * joten tämä ei voi hyväksyä, muuttaa eikä poistaa mitään.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { check } from '../src/lib/pages'

export type NewMealPlan = {
  title: string
  servings: number
  budget: number | null
  estimatedTotal: number
  unpricedCount: number
  note: string | null
  meals: { name: string; description: string | null }[]
  items: { name: string; quantity: number; unit: string | null; estPrice: number | null }[]
}

export type MealPlanStore = {
  /** Tallentaa luonnoksen ja palauttaa sen tunnisteen */
  saveDraft(plan: NewMealPlan): Promise<string>
}

export function supabaseMealPlanStore(client: () => Promise<SupabaseClient>): MealPlanStore {
  return {
    async saveDraft(plan) {
      const supabase = await client()
      const { data } = await supabase.auth.getUser()
      const me = data.user?.id
      if (!me) throw new Error('Käyttäjää ei löytynyt')
      // Lukijatili kirjoittaa omistajan nimiin; omalla tilillä omistaja on käyttäjä itse
      const owners = check(await supabase.from('mcp_readers').select('owner_id').eq('reader_id', me).limit(1)) as {
        owner_id: string
      }[]
      const userId = owners[0]?.owner_id ?? me

      const [created] = check(
        await supabase
          .from('meal_plans')
          .insert({
            user_id: userId,
            title: plan.title,
            servings: plan.servings,
            budget: plan.budget,
            estimated_total: plan.estimatedTotal,
            unpriced_count: plan.unpricedCount,
            note: plan.note,
          })
          .select('id'),
      ) as { id: string }[]

      // Lukija ei voi poistaa luonnosta, joten jos tämä katkeaa, tyhjä luonnos jää omistajan poistettavaksi
      check(
        await supabase.from('meal_plan_meals').insert(
          plan.meals.map((m, position) => ({ plan_id: created.id, user_id: userId, position, name: m.name, description: m.description })),
        ),
      )
      check(
        await supabase.from('shopping_items').insert(
          plan.items.map((i, position) => ({
            plan_id: created.id,
            user_id: userId,
            position,
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            est_price: i.estPrice,
          })),
        ),
      )
      return created.id
    },
  }
}
