/**
 * Kuittitekstin jäsennin: tekstintunnistuksen (OCR) tuottamasta tekstistä
 * poimitaan kauppa, päivämäärä, tuotteet, määrät, alennukset ja loppusumma.
 *
 * Säännöt on tehty suomalaisten ruokakauppojen kuittien mukaan (K-, S-ryhmä, Lidl…).
 * Tulos ei ole koskaan täydellinen, joten käyttäjä tarkistaa sen lomakkeessa.
 */

export type ParsedItem = {
  name: string
  quantity: number
  /** Rivin hinta ennen alennusta (kuten kuitissa) */
  lineTotal: number
  /** Rivin alennus euroina (positiivinen luku) */
  discount: number
  discountPercent: number | null
}

export type ParsedReceipt = {
  store: string | null
  /** YYYY-MM-DD */
  date: string | null
  items: ParsedItem[]
  /** Kuitin "YHTEENSÄ"-rivin summa, jos löytyi */
  total: number | null
}

const round2 = (n: number) => Math.round(n * 100) / 100

/* ---------- Apufunktiot ---------- */

/** Rahasumma rivin lopusta: "4,99", "-1,50", "4.99 A", "4, 99 €" */
const PRICE_AT_END = /(-?)\s?(\d{1,4})\s?[.,]\s?(\d{2})\s*(?:€|eur)?\s*(?:[A-D]|\*)?\s*-?$/i

function priceAtEnd(line: string): { value: number; rest: string } | null {
  const m = line.match(PRICE_AT_END)
  if (!m || m.index === undefined) return null
  let value = Number(`${m[2]}.${m[3]}`)
  // Miinus voi olla luvun edessä tai perässä ("1,50-")
  if (m[1] === '-' || /-\s*$/.test(m[0])) value = -value
  return { value, rest: line.slice(0, m.index).trim() }
}

const num = (s: string) => Number(s.replace(',', '.'))

const STOP = /^(yhteens[aä]|yht\b|summa|total|maksettu|maksu|korttimaksu|kortti|pankkikortti|visa|mastercard|k[aä]teinen|vaihtoraha|veroton|alv|verokanta|vero\b)/i
// Huom. \b ei toimi ä-kirjaimen jälkeen, siksi lookahead
const TOTAL = /^(yhteens[aä]|yht\.?|summa|total|maksettava)(?=[^a-zåäö]|$)/i
const DISCOUNT =
  /(alennus|ale\b|ale-|s[aä][aä]st[oö]|etu\b|plussa-?etu|bonus-?etu|tarjous|kampanja|hinta-?ale|asiakasetu|lidl plus|kuponki|-\s?\d{1,2}\s?%)/i
const SKIP =
  /(pullopantti(?:\s*palautus)?|palautus|y-tunnus|puh\.?|www\.|kuitti|kassa|myyj[aä]|tervetuloa|kiitos|avoinna|osoite|tunniste|arkisto|viite|tapahtuma|maksutapa|sopimus|vastaanotettu|bonus|plussa-?kortti|s-etukortti|asiakasomistaja|^\*+|^-+|^=+)/i
/** "2 KPL 1,19 €/KPL", "2 x 1,19", "0,856 KG 2,10 €/KG", "3 kpl á 1,00" */
const QTY =
  /^(\d+(?:[.,]\d{1,3})?)\s*(kpl|kg|x|×|\*)\s*(?:[xá@à*×]\s*)?(?:(\d+[.,]\d{2})\s*(?:€|eur)?\s*(?:\/\s*(?:kpl|kg))?)?/i

const CHAINS: [RegExp, string][] = [
  [/k-?\s?citymarket/i, 'K-Citymarket'],
  [/k-?\s?supermarket/i, 'K-Supermarket'],
  [/k-?\s?market/i, 'K-Market'],
  [/k-?\s?rauta/i, 'K-Rauta'],
  [/prisma/i, 'Prisma'],
  [/s-?\s?market/i, 'S-Market'],
  [/\bsale\b/i, 'Sale'],
  [/alepa/i, 'Alepa'],
  [/lidl/i, 'Lidl'],
  [/tokmanni/i, 'Tokmanni'],
  [/minimani/i, 'Minimani'],
  [/halpa-?halli/i, 'Halpa-Halli'],
  [/motonet/i, 'Motonet'],
  [/clas\s?ohlson/i, 'Clas Ohlson'],
  [/r-?kioski/i, 'R-kioski'],
  [/\bneste\b/i, 'Neste'],
  [/\babc\b/i, 'ABC'],
  [/\bst1\b/i, 'St1'],
  [/\bteboil\b/i, 'Teboil'],
]

function findStore(lines: string[]): string | null {
  const head = lines.slice(0, 8).join('\n')
  for (const [re, name] of CHAINS) {
    if (re.test(head)) {
      // Kauppakohtainen nimi, esim. "K-Market Keskusta", jos se on samalla rivillä
      const line = lines.slice(0, 8).find((l) => re.test(l))
      const rest = line?.replace(re, '').replace(/[^A-Za-zÅÄÖåäö\s-]/g, '').trim()
      return rest && rest.length >= 3 && rest.length <= 25 ? `${name} ${prettify(rest)}` : name
    }
  }
  // Muuten ensimmäinen kirjaimia sisältävä rivi
  const first = lines.find((l) => /[a-zåäö]{3,}/i.test(l) && !priceAtEnd(l))
  return first ? prettify(first.slice(0, 40)) : null
}

function findDate(text: string): string | null {
  const re = /\b(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})\b/g
  for (const m of text.matchAll(re)) {
    const d = Number(m[1])
    const mo = Number(m[2])
    let y = Number(m[3])
    if (y < 100) y += 2000
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 2000 && y <= 2100) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    }
  }
  return null
}

/** "JAUHELIHA 400G" → "Jauheliha 400g"; siistii OCR-roskat alusta ja lopusta */
function prettify(name: string): string {
  const cleaned = name
    .replace(/^[^A-Za-zÅÄÖåäö0-9]+/, '')
    .replace(/[\s.:;,_*|'"]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  const lower = cleaned.toLocaleLowerCase('fi')
  return lower.charAt(0).toLocaleUpperCase('fi') + lower.slice(1)
}

const hasLetters = (s: string) => /[a-zåäö]{2,}/i.test(s)

/* ---------- Jäsennys ---------- */

export function parseReceiptText(text: string): ParsedReceipt {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  const items: ParsedItem[] = []
  let total: number | null = null
  let pendingName: string | null = null
  let pendingQty: { qty: number; unit: number | null } | null = null
  let started = false

  for (const line of lines) {
    // Loppusumma ja sen jälkeiset maksutiedot
    if (STOP.test(line)) {
      if (TOTAL.test(line) && total === null) total = priceAtEnd(line)?.value ?? null
      if (started) break
      continue
    }

    const price = priceAtEnd(line)
    const qtyMatch = line.match(QTY)
    const last = items[items.length - 1]

    // Alennusrivi kohdistuu edelliseen tuotteeseen
    if (last && DISCOUNT.test(line) && (price?.value ?? 0) < 0) {
      last.discount = round2(last.discount + Math.abs(price!.value))
      const pct = line.match(/(\d{1,2})\s?%/)
      if (pct) last.discountPercent = Number(pct[1])
      continue
    }

    // Määrärivi: "2 KPL 1,19 €/KPL 2,38" tai "2 x 1,19"
    if (qtyMatch && !hasLetters(line.replace(/kpl|kg|eur/gi, ''))) {
      const qty = num(qtyMatch[1])
      const unit = qtyMatch[3] ? num(qtyMatch[3]) : null
      // Rivin lopussa oleva summa, jos se on eri kuin kappalehinta
      const lineTotal = price && (unit === null || Math.abs(price.value - unit) > 0.001 || qty === 1) ? price.value : null

      // Hinnaton tuotenimi + määrärivi, jonka lopussa on rivin summa (K-ryhmän tyyli)
      if (pendingName && lineTotal !== null) {
        items.push({ name: pendingName, quantity: qty, lineTotal, discount: 0, discountPercent: null })
        pendingName = null
        started = true
        continue
      }
      // Edellisen tuotteen perässä (S-ryhmä, Lidl): määrä täsmää hintaan
      if (last && last.quantity === 1 && unit !== null && Math.abs(last.lineTotal - round2(unit * qty)) < 0.02) {
        last.quantity = qty
        continue
      }
      pendingQty = { qty, unit }
      continue
    }

    if (SKIP.test(line)) continue

    if (price && price.value > 0 && hasLetters(price.rest)) {
      const name = prettify(price.rest)
      let quantity = 1
      if (pendingQty) {
        quantity = pendingQty.qty
        pendingQty = null
      }
      items.push({ name, quantity, lineTotal: price.value, discount: 0, discountPercent: null })
      pendingName = null
      started = true
      continue
    }

    // Tuotenimi ilman hintaa: hinta tulee seuraavalla määrärivillä
    if (!price && hasLetters(line) && started) {
      pendingName = prettify(line)
      continue
    }
    // Ennen ensimmäistä tuotetta: kaupan nimi on otsikkoa, muu hinnaton rivi voi olla tuotenimi
    if (!price && hasLetters(line) && !started) {
      pendingName = CHAINS.some(([re]) => re.test(line)) ? null : prettify(line)
    }
  }

  return {
    store: findStore(lines),
    date: findDate(text),
    items: items.filter((i) => i.name.length >= 2),
    total,
  }
}

/** Luettujen rivien summa alennusten jälkeen – verrataan kuitin YHTEENSÄ-riviin */
export const parsedSum = (r: ParsedReceipt) =>
  round2(r.items.reduce((s, i) => s + i.lineTotal - i.discount, 0))
