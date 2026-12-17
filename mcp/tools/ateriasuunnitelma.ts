import { purchaseHistory } from '../../src/lib/purchaseHistory'
import { nameKey } from '../../src/lib/stats'
import { estimateShoppingList, type ListItem } from '../../src/lib/shoppingEstimate'
import { inputError } from '../errors'
import type { MealPlanStore } from '../mealPlanStore'
import type { ShoppingData } from '../shoppingData'

export type ArvioiKauppalistaArgs = { kauppalista: ListItem[]; budjetti?: number }

export type TallennaAteriasuunnitelmaArgs = {
  otsikko: string
  henkilomaara: number
  budjetti?: number
  ateriat: { nimi: string; kuvaus?: string }[]
  kauppalista: ListItem[]
  huomio?: string
}

/** Sama tuote kahdesti listassa kertoisi hinnan kahteen kertaan: pyydetään yhdistämään */
function assertNoDuplicates(items: readonly ListItem[]) {
  const seen = new Set<string>()
  for (const { nimi } of items) {
    const key = nameKey(nimi)
    if (seen.has(key)) throw inputError(`Tuote "${nimi}" on listalla kahdesti. Yhdistä rivit ja summaa määrät.`)
    seen.add(key)
  }
}

function estimate({ receipts }: ShoppingData, items: ListItem[], budget: number | undefined, today: string) {
  assertNoDuplicates(items)
  return estimateShoppingList(purchaseHistory(receipts, today), items, budget)
}

/** Hinta-arvio ilman tallennusta: agentti hioo listaa tällä, kunnes se mahtuu budjettiin */
export function arvioiKauppalista(data: ShoppingData, { kauppalista, budjetti }: ArvioiKauppalistaArgs, today: string) {
  const e = estimate(data, kauppalista, budjetti, today)
  return {
    arvio_yhteensa: e.yhteensa,
    budjetti: budjetti ?? null,
    yli_budjetin: e.yli,
    ilman_hintaa: e.ilmanHintaa,
    rivit: e.rivit.map((r) => ({ nimi: r.nimi, maara: r.maara, tunnistettu: r.tuote, hinta_arvio: r.hinta })),
  }
}

/** Tallentaa luonnoksen. Hinnat laskee palvelin; hyväksyntä kuuluu käyttäjälle sovelluksessa. */
export async function tallennaAteriasuunnitelma(
  data: ShoppingData,
  store: MealPlanStore,
  args: TallennaAteriasuunnitelmaArgs,
  today: string,
) {
  const e = estimate(data, args.kauppalista, args.budjetti, today)
  const id = await store.saveDraft({
    title: args.otsikko.trim(),
    servings: args.henkilomaara,
    budget: args.budjetti ?? null,
    estimatedTotal: e.yhteensa,
    unpricedCount: e.ilmanHintaa.length,
    note: args.huomio?.trim() || null,
    meals: args.ateriat.map((m) => ({ name: m.nimi.trim(), description: m.kuvaus?.trim() || null })),
    items: e.rivit.map((r) => ({ name: r.nimi.trim(), quantity: r.maara, unit: r.yksikko?.trim() || null, estPrice: r.hinta })),
  })
  return {
    tallennettu: true,
    luonnos: true,
    suunnitelma_id: id,
    arvio_yhteensa: e.yhteensa,
    yli_budjetin: e.yli,
    ilman_hintaa: e.ilmanHintaa,
    huom: 'Tämä on luonnos. Käyttäjä tarkistaa, muokkaa ja hyväksyy sen sovelluksessa.',
  }
}
