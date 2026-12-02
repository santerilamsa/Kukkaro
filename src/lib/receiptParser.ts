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

/** Rahasummat rivillä: "4,99", "-1,50", "4.99", "4, 99", "1,50-" */
const MONEY = /([-–—]?)(\d{1,4})\s?[.,]\s?(\d{2})(?![\d])([-–—]?)/g
/** OCR lukee miinusmerkin usein ajatusviivaksi */
const isMinus = (s: string | undefined) => !!s && /[-–—]/.test(s)

/**
 * Rivin hinta: viimeinen rahasumma, jonka perässä ei ole muuta kuin roskaa
 * (verokirjain, €, viiva, OCR-sotku kuten "2.0"). Joissain kuiteissa on kaksi
 * hintasaraketta (yksikkö ja rivi) – silloin viimeinen on rivin summa.
 * rest = teksti ennen ensimmäistä rahasummaa, eli tuotteen nimi.
 */
function priceAtEnd(line: string): { value: number; rest: string } | null {
  const matches = [...line.matchAll(MONEY)]
  if (matches.length === 0) return null
  const last = matches[matches.length - 1]
  const after = line.slice(last.index! + last[0].length)
  // Perässä saa olla enintään lyhyt kirjaimeton pätkä tai yksi verokirjain
  if (after.trim().length > 8 || /[a-zåäö]{2,}/i.test(after)) return null
  let value = Number(`${last[2]}.${last[3]}`)
  if (isMinus(last[1]) || isMinus(last[4])) value = -value
  // Päivämäärä tai kellonaika ("25.10.26", "11.32") ei ole hinta, jos edessä on päivä
  const first = matches[0]
  return { value, rest: line.slice(0, first.index!).trim() }
}

/** EAN-viivakoodi rivin alussa (8–14 numeroa) */
const EAN = /^\d{8,14}\s+/

/** Päivämäärä: "25.10.26", "1.5.2026" */
const DATE = /\b(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})\b/
/** Varalla, jos OCR on pudottanut pisteen: "25.10 26". Vain päivämäärän etsintään, ei rivien ohitukseen. */
const DATE_LOOSE = /\b(\d{1,2})\s?[./-]\s?(\d{1,2})\s(\d{4}|\d{2})\b/

/** Kärkkäisen ym. monipakkausalennus: rivi alkaa "3,00* TUOTE" */
const DISCOUNT_MARK = /^\d{1,3}[.,]\d{2}\s?[*x×]\s*[a-zåäö]/i

/** Määrärivin tunnus: "2 x", "3 KPL", "0,5 kg" */
const QTY_MARK = /\d\s*(x|×|kpl|kg)\b/i

const num = (s: string) => Number(s.replace(',', '.'))

/*
 * Ohitettavat ja lopettavat sanat osuvat vain kokonaisina sanoina (tai lueteltuina yhdyssanoina),
 * jotta tuotteet kuten "Muovikassa", "Puhdistusaine" tai "Korttipeli" eivät katoa.
 * Huom. \b ei toimi ä-kirjaimen vieressä, siksi lookaround.
 */
const NOT_BEFORE = '(?<![a-zåäö])'
const NOT_AFTER = '(?![a-zåäö])'

const STOP = new RegExp(
  '^(?:yhteens[aä]n?|yht|summa|total|maksettu|maksettava|maksu(?:tapa|pääte|kortti|tapahtuma)?|korttimaksu|' +
    'kortti(?:tapahtuma|osto|numero|nro|automaatti|veloitus|tosite)?|pankkikortti|visa|mastercard|' +
    'k[aä]teinen|k[aä]teismaksu|vaihtoraha|veroton|alv|verokanta|vero)' +
    NOT_AFTER,
  'i',
)
const TOTAL = /^(yhteens[aä]|yht\.?|summa|total|maksettava)(?=[^a-zåäö]|$)/i
const DISCOUNT =
  /(alennus|ale\b|ale-|s[aä][aä]st[oö]|etu\b|plussa-?etu|bonus-?etu|tarjous|kampanja|hinta-?ale|asiakasetu|lidl plus|kuponki|-\s?\d{1,2}\s?%)/i

/** Sanat, jotka ohittavat rivin vain kokonaisina */
const SKIP_WORDS = [
  '(?:itsepalvelu)?kassa(?:n?ro|numero)?',
  '(?:kassa|asiakas|kortti)?kuitti(?:n?ro|numero)?',
  'myyj[aä]',
  'tervetuloa',
  'kiitos',
  'avoinna',
  'osoite',
  '[a-zåäö]*tunniste',
  'arkisto(?:intitunnus|intunnus|tunnus)?',
  '(?:maksu)?viite(?:numero|nro)?',
  '[a-zåäö]*tapahtuma(?:n?ro|numero|tunnus)?',
  'maksutapa',
  'sopimus(?:numero|nro)?',
  'vastaanotettu',
  'bonus(?:ta|ostot|kertymä|kortti)?',
]
const SKIP = new RegExp(
  `${NOT_BEFORE}(?:${SKIP_WORDS.join('|')})${NOT_AFTER}` +
    // "Puh. 010 123", "Puhelin: 09…" mutta ei "Puhelinkotelo"
    `|${NOT_BEFORE}puh(?:elin)?(?=\\s*[.:]|\\s*\\+?\\d{2})` +
    // Pantin palautus yhdyssanoineen mutta ei "Palautusjuoma"
    `|palautus${NOT_AFTER}` +
    '|y-tunnus|www\\.|plussa-?kortti|s-etukortti|asiakasomistaja|^\\*+|^-+|^=+',
  'i',
)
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
  [/k[aä]rkk[aä]i/i, 'Kärkkäinen'],
  [/verkkokauppa/i, 'Verkkokauppa.com'],
  [/gigantti/i, 'Gigantti'],
  [/\bpower\b/i, 'Power'],
  [/\bjysk\b/i, 'Jysk'],
  [/\bikea\b/i, 'IKEA'],
  [/biltema/i, 'Biltema'],
  [/stockmann/i, 'Stockmann'],
  [/apteekki/i, 'Apteekki'],
  [/hesburger/i, 'Hesburger'],
  [/mcdonald/i, "McDonald's"],
  [/sokos/i, 'Sokos'],
  [/\bh&m\b/i, 'H&M'],
  [/puuilo/i, 'Puuilo'],
  [/\bxxl\b/i, 'XXL'],
  [/intersport/i, 'Intersport'],
  [/\bacti?on\b/i, 'Action'],
]

function findStore(lines: string[]): string | null {
  const headLines = lines.slice(0, 12)
  const head = headLines.join('\n')
  for (const [re, name] of CHAINS) {
    if (re.test(head)) {
      // Kauppakohtainen nimi, esim. "K-Market Keskusta", jos se on samalla rivillä
      const line = headLines.find((l) => re.test(l))
      // Poistetaan koko sana, jossa ketjun nimi on, ja logon irralliset kirjaimet ("K, Kärkkäinen")
      const rest = line
        ?.replace(new RegExp(`\\S*(?:${re.source})\\S*`, 'i'), '')
        .replace(/[^A-Za-zÅÄÖåäö\s-]/g, '')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .join(' ')
        .trim()
      const looksLikeName = rest && rest.length >= 3 && rest.length <= 25 && !SKIP.test(rest) && rest.split(' ').length <= 3
      return looksLikeName ? `${name} ${prettify(rest)}` : name
    }
  }
  // Muuten alusta lyhyt, numeroton rivi (logo-teksti). Jos sellaista ei ole, jätetään tyhjäksi.
  const first = lines
    .slice(0, 5)
    .find((l) => /[a-zåäö]{3,}/i.test(l) && !/\d/.test(l) && !SKIP.test(l) && l.length <= 30 && l.split(' ').length <= 4)
  return first ? prettify(first) : null
}

function findDate(text: string): string | null {
  const thisYear = new Date().getFullYear()
  const valid = (m: RegExpMatchArray) => {
    const d = Number(m[1])
    const mo = Number(m[2])
    let y = Number(m[3])
    if (y < 100) y += 2000
    // Kuitti on tältä tai muutamalta edelliseltä vuodelta
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= thisYear - 5 && y <= thisYear + 1) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    }
    return null
  }
  for (const m of text.matchAll(new RegExp(DATE.source, 'g'))) {
    const iso = valid(m)
    if (iso) return iso
  }
  // Varalla: pisteen puuttuessa vain riveiltä, joilla on myös kellonaika tai kuitti-sana
  for (const line of text.split(/\r?\n/)) {
    if (!/(\d{1,2}[.:]\d{2}\s*$)|kuitti|pvm|p[aä]iv/i.test(line)) continue
    const m = line.match(DATE_LOOSE)
    const iso = m && valid(m)
    if (iso) return iso
  }
  return null
}

/** "JAUHELIHA 400G" → "Jauheliha 400g"; siistii OCR-roskat alusta ja lopusta */
function prettify(name: string): string {
  const cleaned = name
    .replace(/^[^A-Za-zÅÄÖåäö0-9]+/, '')
    .replace(/[\s.:;,_*|'"=—–-]+$/, '')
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
    .map((l) =>
      l
        .replace(/\s+/g, ' ')
        // OCR lukee nollan usein O-kirjaimeksi numeron keskellä: "3,0O" → "3,00", "1O,50" → "10,50"
        .replace(/(\d[.,]?\d?)[OoQ](?=[\d.,*x×\s]|$)/g, '$10')
        .replace(/(\d[.,])[OoQ](\d)/g, '$10$2')
        .trim(),
    )
    .filter(Boolean)

  const items: ParsedItem[] = []
  let total: number | null = null
  let pendingName: string | null = null
  let pendingQty: { qty: number; unit: number | null } | null = null
  let started = false

  // Rivin vaihtoehtoiset hintalukemat (sama hinta voi olla kuitissa monta kertaa)
  const candidates = new Map<ParsedItem, number[]>()

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]
    // Loppusumma ja sen jälkeiset maksutiedot
    if (STOP.test(line)) {
      if (TOTAL.test(line) && total === null) total = priceAtEnd(line)?.value ?? null
      if (started) break
      continue
    }

    const price = priceAtEnd(line)
    // "6438014404103 2,000 x 7,50": viivakoodin perässä oleva määrä (Kärkkäinen ym.)
    const qtyMatch = line.replace(EAN, '').match(QTY)
    const last = items[items.length - 1]

    // Alennusrivi kohdistuu edelliseen tuotteeseen:
    //  - alennus-sana ja miinusmerkkinen summa ("ALENNUS 30% -1,50")
    //  - mikä tahansa miinusmerkkinen rivi tuotteen alla (pantin palautusta lukuun ottamatta)
    //  - Kärkkäisen tyyli "3,00* LE-ON ULTRASOFT -10,97", vaikka OCR pudottaisi miinuksen
    const deposit = /pantti|palautus/i.test(line)
    const multiBuy = DISCOUNT_MARK.test(line)
    if (
      last &&
      price &&
      !deposit &&
      ((price.value < 0 && (DISCOUNT.test(line) || hasLetters(line))) || (multiBuy && price.value !== 0))
    ) {
      last.discount = round2(last.discount + Math.abs(price.value))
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

    // Päivämäärä- ja kellonaikarivit ("25.10.26 11.32") eivät ole tuotteita
    if (SKIP.test(line) || DATE.test(line)) continue

    if (price && price.value > 0 && hasLetters(price.rest)) {
      const name = prettify(price.rest)
      let quantity = 1
      if (pendingQty) {
        quantity = pendingQty.qty
        pendingQty = null
      }
      // Hintalukemat: tämän rivin summat + seuraava kirjaimeton rivi (esim. viivakoodi + hinta),
      // jos se ei ole määrärivi. Useimmin luettu arvo voittaa; tasapelissä rivin viimeinen.
      const own = moneyValues(line)
      const next = lines[li + 1] ?? ''
      const extra = !hasLetters(next) && !QTY_MARK.test(next) ? moneyValues(next) : []
      const all = [...own, ...extra]
      const lineTotal = mostFrequent(all, price.value)
      const item = { name, quantity, lineTotal, discount: 0, discountPercent: null }
      items.push(item)
      candidates.set(item, all)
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

  const result = items.filter((i) => i.name.length >= 2)
  if (total !== null) repairWithTotal(result, candidates, total)

  return {
    store: findStore(lines),
    date: findDate(text),
    items: result,
    total,
  }
}

/** Kaikki positiiviset rahasummat rivillä */
function moneyValues(line: string): number[] {
  return [...line.matchAll(MONEY)].filter((m) => !isMinus(m[1]) && !isMinus(m[4])).map((m) => Number(`${m[2]}.${m[3]}`))
}

/** Useimmin esiintyvä arvo; tasapelissä fallback (rivin viimeinen hinta) */
function mostFrequent(values: number[], fallback: number): number {
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best = fallback
  let bestCount = counts.get(fallback) ?? 0
  for (const [v, c] of counts) if (c > bestCount) [best, bestCount] = [v, c]
  return best
}

/**
 * Jos luettu summa ei täsmää kuitin loppusummaan, kokeillaan yhden rivin
 * vaihtoehtoista lukemaa, joka saisi summan täsmäämään (OCR lukee esim. 2,29 → 2,28).
 */
function repairWithTotal(items: ParsedItem[], candidates: Map<ParsedItem, number[]>, total: number) {
  const close = (a: number, b: number) => Math.abs(a - b) < 0.005
  const paid = round2(items.reduce((s, i) => s + i.lineTotal - i.discount, 0))
  if (close(total, paid)) return

  // Tulkinnat alennuksille. Joissain kuiteissa (Kärkkäinen) rivin hinta on jo
  // alennettu ja alennusrivi vain kertoo säästön: silloin alennusta ei vähennetä
  // vaan rivin normaalihinta on hinta + alennus.
  const discounted = items.filter((i) => i.discount > 0)
  const scenarios: ParsedItem[][] = [[]]
  if (discounted.length > 0) scenarios.push(discounted, ...discounted.map((i) => [i]))

  // Kokeillaan ensin pelkkiä tulkintoja, sitten tulkinta + yksi OCR-korjaus
  for (const withOcrFix of [false, true]) {
    for (const netItems of scenarios) {
      const base = round2(paid + netItems.reduce((s, i) => s + i.discount, 0))
      if (!withOcrFix) {
        if (netItems.length > 0 && close(total, base)) return applyNet(netItems)
        continue
      }
      const diff = round2(total - base)
      for (const item of items) {
        const alt = candidates.get(item)?.find((c) => close(c - item.lineTotal, diff))
        if (alt !== undefined) {
          applyNet(netItems)
          // Normaalihinnan korjaus siirtää myös vaihtoehtoista lukemaa
          item.lineTotal = netItems.includes(item) ? round2(alt + item.discount) : alt
          return
        }
      }
    }
  }
}

function applyNet(items: ParsedItem[]) {
  for (const i of items) i.lineTotal = round2(i.lineTotal + i.discount)
}

/** Luettujen rivien summa alennusten jälkeen – verrataan kuitin YHTEENSÄ-riviin */
export const parsedSum = (r: ParsedReceipt) =>
  round2(r.items.reduce((s, i) => s + i.lineTotal - i.discount, 0))
