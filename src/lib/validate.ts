// Lomakkeiden järkevyystarkistukset. Palauttavat virhetekstin tai null, jos kaikki on kunnossa.

/** Suurin sallittu summa euroina (rivi tai koko kuitti) */
export const MAX_AMOUNT = 100_000
/** Suurin sallittu määrä (kpl tai kg) */
export const MAX_QUANTITY = 10_000

const maxText = (n: number) => n.toLocaleString('fi-FI')

type Item = { quantity: number; unitPrice: number; lineTotal: number; discount: number }

export function itemError(label: string, { quantity, unitPrice, lineTotal, discount }: Item): string | null {
  if (quantity > MAX_QUANTITY) return `Määrä on liian suuri: ${label} (enintään ${maxText(MAX_QUANTITY)})`
  if (unitPrice < 0) return `Hinta ei voi olla negatiivinen: ${label}`
  if (unitPrice > MAX_AMOUNT || lineTotal > MAX_AMOUNT) {
    return `Hinta on liian suuri: ${label} (enintään ${maxText(MAX_AMOUNT)} €)`
  }
  if (discount > MAX_AMOUNT) return `Alennus on liian suuri: ${label}`
  return null
}

export function totalError(total: number): string | null {
  return total > MAX_AMOUNT ? `Kuitin summa on liian suuri (enintään ${maxText(MAX_AMOUNT)} €).` : null
}

/** Päivät muodossa VVVV-KK-PP, joten merkkijonovertailu riittää */
export function dateError(date: string, today: string): string | null {
  return date > today ? 'Päivämäärä ei voi olla tulevaisuudessa.' : null
}

/** Tuotteen nimen enimmäispituus */
export const MAX_NAME_LENGTH = 100

export function productNameError(name: string): string | null {
  const n = name.trim()
  if (!n) return 'Anna tuotteelle nimi.'
  return n.length > MAX_NAME_LENGTH ? `Nimi on liian pitkä (enintään ${MAX_NAME_LENGTH} merkkiä).` : null
}
