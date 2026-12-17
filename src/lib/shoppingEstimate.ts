/**
 * Kauppalistan hinta-arvio ostohistoriasta. Agentti antaa vain tuotteet ja määrät;
 * hinnat ja summa tulevat täältä, koska laskenta kuuluu koodiin eikä mallille.
 */
import { canonicalNames } from './productNames'
import type { PurchasedProduct } from './purchaseHistory'

export type ListItem = { nimi: string; maara: number; yksikko?: string }

export type EstimatedItem = ListItem & {
  /** Ostohistorian tuote, johon rivi tunnistettiin; null = ei ostettu ennen */
  tuote: string | null
  /** Rivin hinta-arvio euroina; null = hintaa ei tiedossa */
  hinta: number | null
}

export type ShoppingEstimate = {
  rivit: EstimatedItem[]
  /** Vain riveistä, joille hinta tunnetaan */
  yhteensa: number
  ilmanHintaa: string[]
  /** Paljonko budjetti ylittyy euroina; null = ei ylity tai budjettia ei annettu */
  yli: number | null
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function estimateShoppingList(history: readonly PurchasedProduct[], items: readonly ListItem[], budget?: number | null): ShoppingEstimate {
  // Sama nimien yhdistäminen kuin ostohistoriassa, joten "pirkka MAITO 1 l" löytää "Pirkka maito 1 l":n
  const canon = canonicalNames([...history.map((p) => p.name), ...items.map((i) => i.nimi)])

  const rivit = items.map((item) => {
    const match = history.find((p) => canon.get(p.name) === canon.get(item.nimi))
    return { ...item, tuote: match?.name ?? null, hinta: match ? round2(match.estimatedPrice * item.maara) : null }
  })
  const yhteensa = round2(rivit.reduce((sum, r) => sum + (r.hinta ?? 0), 0))
  return {
    rivit,
    yhteensa,
    ilmanHintaa: rivit.filter((r) => r.hinta === null).map((r) => r.nimi),
    yli: budget != null && yhteensa > budget ? round2(yhteensa - budget) : null,
  }
}
