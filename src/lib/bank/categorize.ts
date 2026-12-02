import type { BankTransaction } from './types'

/*
 * Tilitapahtuman luokittelu: omat säännöt → valmiit säännöt → luokittelematon (null).
 * Kategoriat tunnistetaan nimellä; samat nimet lisätään tietokantaan oletuskategorioiksi.
 */

export type CategoryKind = 'expense' | 'income' | 'transfer'

export const DEFAULT_CATEGORIES = [
  { name: 'Ruoka', kind: 'expense' },
  { name: 'Asuminen', kind: 'expense' },
  { name: 'Liikenne', kind: 'expense' },
  { name: 'Viihde', kind: 'expense' },
  { name: 'Tilaukset', kind: 'expense' },
  { name: 'Terveys', kind: 'expense' },
  { name: 'Ostokset', kind: 'expense' },
  { name: 'Muut menot', kind: 'expense' },
  { name: 'Tulot', kind: 'income' },
  { name: 'Omat siirrot', kind: 'transfer' },
] as const satisfies readonly { name: string; kind: CategoryKind }[]

export type DefaultCategory = (typeof DEFAULT_CATEGORIES)[number]['name']

/** Käyttäjän oma sääntö: jos hakusana löytyy saajasta tai viestistä, valitaan kategoria */
export type OwnRule = { keyword: string; category: string }

export type Categorization = { category: string | null; source: 'own' | 'builtin' | null }

/**
 * Valmiit hakusanat. Tavallinen sana osuu vain kokonaisena ("VR" ei osu sanaan "VRK"),
 * tähdellä alkava myös yhdyssanan sisältä ("*APTEEKKI" osuu sanaan "KESKUSAPTEEKKI").
 */
const BUILTIN: [DefaultCategory, string[]][] = [
  ['Ruoka', [
    'K MARKET', 'K SUPERMARKET', 'K CITYMARKET', 'S MARKET', 'PRISMA', 'SALE', 'ALEPA', 'LIDL', 'M MARKET',
    'HESBURGER', 'MCDONALDS', 'BURGER KING', 'KOTIPIZZA', 'SUBWAY', 'WOLT', 'FOODORA', '*RAVINTOLA', '*PIZZERIA',
  ]],
  ['Liikenne', ['VR', 'HSL', 'MATKAHUOLTO', 'NESTE', 'ST1', 'SHELL', 'TEBOIL', 'ABC', '*PYSÄKÖINTI', 'EASYPARK']],
  ['Tilaukset', ['NETFLIX', 'SPOTIFY', 'HBO', 'DISNEY PLUS', 'YOUTUBE', 'VIAPLAY', 'ELISA', 'TELIA', 'DNA']],
  ['Viihde', ['FINNKINO', 'STEAM', 'STEAMGAMES', 'PLAYSTATION', 'NINTENDO', 'VEIKKAUS']],
  ['Terveys', ['*APTEEKKI', 'TERVEYSTALO', 'MEHILÄINEN', 'PIHLAJALINNA']],
  ['Ostokset', [
    'TOKMANNI', 'KÄRKKÄINEN', 'PUUILO', 'MOTONET', 'IKEA', 'H&M', 'GIGANTTI', 'VERKKOKAUPPA COM',
    'CLAS OHLSON', 'SOKOS', 'ALKO',
  ]],
  ['Asuminen', ['*ENERGIA', '*SÄHKÖ', '*VUOKRA', '*VASTIKE']],
]

/** Isot kirjaimet; väliviivat, pisteet ja muut erottimet välilyönneiksi */
const normalize = (text: string) =>
  text
    .toLocaleUpperCase('fi')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}&]+/gu, ' ')
    .trim()

function matches(text: string, keyword: string) {
  const inside = keyword.startsWith('*')
  const word = normalize(keyword)
  return inside ? text.includes(word) : ` ${text} `.includes(` ${word} `)
}

/** Vuokra ja vastike kerrotaan usein vain viestissä */
const MESSAGE_KEYWORDS = new Set(['*VUOKRA', '*VASTIKE'])

function builtinCategory(tx: BankTransaction): DefaultCategory | null {
  const name = normalize(tx.counterparty)
  const message = normalize(tx.message ?? '')
  // Palkka on tuloa, vaikka maksaja olisi esimerkiksi ruokakauppa
  if (tx.amount > 0 && tx.type !== null && normalize(tx.type) === 'PALKKA') return 'Tulot'
  const found = BUILTIN.find(([, keywords]) =>
    keywords.some((k) => matches(name, k) || (MESSAGE_KEYWORDS.has(k) && matches(message, k))),
  )
  if (found) return found[0]
  // Muu saapuva raha on tuloa. Kaupan hyvitys osui jo yllä kaupan kategoriaan.
  return tx.amount > 0 ? 'Tulot' : null
}

function ownCategory(tx: BankTransaction, rules: readonly OwnRule[]): string | null {
  const text = normalize(`${tx.counterparty} ${tx.message ?? ''}`)
  let best: { length: number; category: string } | null = null
  for (const rule of rules) {
    const keyword = normalize(rule.keyword)
    // Pisin osuva hakusana on tarkin
    if (keyword && text.includes(keyword) && (!best || keyword.length > best.length)) {
      best = { length: keyword.length, category: rule.category }
    }
  }
  return best?.category ?? null
}

export function categorize(tx: BankTransaction, rules: readonly OwnRule[] = []): Categorization {
  const own = ownCategory(tx, rules)
  if (own !== null) return { category: own, source: 'own' }
  const builtin = builtinCategory(tx)
  return { category: builtin, source: builtin === null ? null : 'builtin' }
}
