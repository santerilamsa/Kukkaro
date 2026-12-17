/* Työkalujen vastausten ylärajat, jottei yksi kutsu täytä mallin kontekstia */

export const MAX_TAPAHTUMAT = 500
export const MAX_POIKKEAMAT = 100
export const MAX_AJOT = 50
export const MAX_TUOTTEET = 200

/** Katkaisee vastauksen listan ja kertoo siitä; muut kentät (esim. summat) koskevat yhä kaikkia */
export function rajaa<K extends string, T extends Record<K, unknown[]>>(result: T, key: K, max: number) {
  const list = result[key]
  if (list.length <= max) return result
  return { ...result, [key]: list.slice(0, max), katkaistu: { loytyi: list.length, naytetaan: max } }
}
