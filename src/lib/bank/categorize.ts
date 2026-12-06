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

/** Käyttäjän oma sääntö: jos hakusana löytyy kokonaisina sanoina saajasta tai viestistä, valitaan kategoria */
export type OwnRule = { keyword: string; category: string }

export type Categorization = { category: string | null; source: 'own' | 'builtin' | null }

/**
 * Valmiit hakusanat. Tavallinen sana osuu vain kokonaisena ("VR" ei osu sanaan "VRK"),
 * tähdellä alkava myös yhdyssanan sisältä ("*APTEEKKI" osuu sanaan "KESKUSAPTEEKKI"),
 * ja kursorilla (^) alkava vain saajan alusta ("^SALE" osuu "SALE KEMPELE", ei "HOTEL SALE").
 */
const BUILTIN: [DefaultCategory, string[]][] = [
  ['Ruoka', [
    'K MARKET', 'K SUPERMARKET', 'K CITYMARKET', 'S MARKET', 'PRISMA', '^SALE', 'ALEPA', 'LIDL', 'M MARKET',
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
export const normalize = (text: string) =>
  text
    .toLocaleUpperCase('fi')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}&]+/gu, ' ')
    .trim()

function matches(text: string, keyword: string) {
  const word = normalize(keyword)
  if (keyword.startsWith('*')) return text.includes(word)
  // Ketjun nimi on yleensä saajan alussa; yleinen sana muualla ("HOTEL SALE") ei ole sama ketju
  if (keyword.startsWith('^')) return `${text} `.startsWith(`${word} `)
  return ` ${text} `.includes(` ${word} `)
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

/** Tapahtumaan osuvista säännöistä tarkin eli pisin hakusana, tai null */
export function matchingRule<T extends { keyword: string }>(
  tx: { counterparty: string; message: string | null },
  rules: readonly T[],
): T | null {
  // Kentät haetaan erikseen, ettei hakusana osu saajan lopun ja viestin alun yli
  const fields = [normalize(tx.counterparty), normalize(tx.message ?? '')]
  let best: { length: number; rule: T } | null = null
  for (const rule of rules) {
    const keyword = normalize(rule.keyword)
    if (keyword && fields.some((text) => matches(text, keyword)) && (!best || keyword.length > best.length)) {
      best = { length: keyword.length, rule }
    }
  }
  return best?.rule ?? null
}

export function categorize(tx: BankTransaction, rules: readonly OwnRule[] = []): Categorization {
  const own = matchingRule(tx, rules)
  if (own) return { category: own.category, source: 'own' }
  const builtin = builtinCategory(tx)
  return { category: builtin, source: builtin === null ? null : 'builtin' }
}
