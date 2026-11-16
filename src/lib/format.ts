const eur = new Intl.NumberFormat('fi-FI', { style: 'currency', currency: 'EUR' })
const date = new Intl.DateTimeFormat('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric' })

export const formatEur = (value: number) => eur.format(value)

export const formatDate = (iso: string) => date.format(new Date(`${iso}T00:00:00`))

export const todayIso = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** "4,99" / "4.99" / "4,99 €" → 4.99. Tyhjä tai virheellinen → null */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/€/g, '').replace(/\s/g, '').replace(',', '.')
  if (cleaned === '') return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? round2(n) : null
}

export type Discount = { amount: number; percent: number | null }

/**
 * Alennus syötetään joko euroina ("1,50") tai prosentteina ("30%" / "-30 %").
 * Hinta on maksettu hinta alennuksen jälkeen, joten prosentista lasketaan
 * alkuperäinen hinta: alennus = hinta * p / (100 - p).
 */
export function parseDiscount(input: string, paidPrice: number | null): Discount | null {
  const trimmed = input.replace(/\s/g, '').replace(/^-/, '')
  if (trimmed === '') return { amount: 0, percent: null }

  if (trimmed.endsWith('%')) {
    const p = parseAmount(trimmed.slice(0, -1))
    if (p === null || p <= 0 || p >= 100 || paidPrice === null) return null
    return { amount: round2((paidPrice * p) / (100 - p)), percent: p }
  }

  const amount = parseAmount(trimmed)
  if (amount === null || amount < 0) return null
  return { amount, percent: null }
}

/** Numero lomakkeen tekstikenttään: 4.5 → "4,50" */
export const amountToInput = (n: number) => n.toFixed(2).replace('.', ',')
