import { PAGE_BREAK } from './lines'
import type { Balance, BankTransaction, Statement } from './types'

/*
 * S-Pankin PDF-tiliotteen tekstirivit. Yksi tapahtuma näyttää tältä:
 *
 *   KIRJAUSPÄIVÄ 02.11.26 SALDO 30.10.26 11,67+     (saldo vain otteen alussa)
 *   261102390000000001 A 3110 K-MARKET ESIMERKKI 3 4,18-
 *   0111 KORTTIOSTO
 *   123456******7890 261031000001                   (kortti ja ostoviite)
 *   K-MARKET ESIMERKKI OULU
 *
 * Ensimmäisellä rivillä: arkistointitunnus, valinnainen kirjain, maksupäivä (ppkk),
 * saaja/maksaja, järjestysnumero ja summa, jonka etumerkki on perässä.
 */

const DATE = String.raw`(\d{2})\.(\d{2})\.(\d{2})`
/** Summa, jonka tuhaterotin on välilyönti ("1 234,56-"); piste hyväksytään varmuuden vuoksi. */
const AMOUNT = String.raw`(\d{1,3}(?:[ .]\d{3})+,\d{2}|\d+,\d{2})([+-])`

const BOOKING = new RegExp(`^KIRJAUSPÄIVÄ ${DATE}`)
const BALANCE = new RegExp(`SALDO ${DATE} ${AMOUNT}`)
const START = /^(\d{18}) (?:[A-ZÅÄÖ] )?(\d{2})(\d{2}) (.+)$/
const TYPE = /^\d{4} (.+)$/
const CARD = /^\d{6}\*+\d{4}\b/
/** Otsikot, joiden seuraavalla rivillä on arvo, jota ei tallenneta (tilinumerot, viitteet). */
const SKIP_WITH_VALUE = new Set(['MAKSAJAN VIITE', 'ARKISTOINTITUNNUS', 'IBAN', 'BIC', 'SAAJAN TILINUMERO'])

/** Tilinumero viestin seassa: maakoodi, tarkiste ja numeroryhmät */
const IBAN = /\b[A-Z]{2}\d{2}(?: ?\d{4}){3,}(?: ?\d{1,3})?/g

const isoDate = (day: string, month: string, year: string) => `20${year}-${month}-${day}`

/** "1.527,38" tai "1 527,38" + etumerkki → -1527.38 */
const toAmount = (digits: string, sign: string) =>
  Number(digits.replace(/[ .]/g, '').replace(',', '.')) * (sign === '-' ? -1 : 1)

/** Maksupäivässä ei ole vuotta: joulukuun osto voi kirjautua vasta tammikuussa. */
function paidDate(day: string, month: string, bookedOn: string) {
  const year = Number(bookedOn.slice(0, 4))
  const previous = Number(month) > Number(bookedOn.slice(5, 7))
  return `${previous ? year - 1 : year}-${month}-${day}`
}

/** Erottaa rivin lopusta järjestysnumeron ja summan. */
function splitTail(text: string, expected: number | null) {
  // Välilyönti tuhaterottimena tekee rajasta tulkinnanvaraisen: odotettu järjestysnumero ratkaisee.
  // Ilman sitä valitaan ensimmäinen kohta, josta alkaa kelvollinen numero ja summa.
  const m =
    (expected === null ? null : text.match(new RegExp(`^(.*?) (${expected}) ${AMOUNT}$`))) ??
    text.match(new RegExp(String.raw`^(.*?) (\d+) ${AMOUNT}$`))
  if (!m) return null
  return { counterparty: m[1].trim(), number: Number(m[2]), amount: toAmount(m[3], m[4]) }
}

/** Keskeneräinen tapahtuma, jonka lisärivejä vielä luetaan. */
type Draft = { tx: BankTransaction; details: string[]; card: boolean; skipNext: boolean; newPage: boolean }

function finish({ tx, details, card }: Draft): BankTransaction {
  // Tilinumeroita ei tallenneta, vaikka sellainen eksyisi viestiriville
  const message = details.join(' ').replace(IBAN, '').replace(/\s+/g, ' ').trim()
  // Korttiostossa lisärivit vain toistavat kaupan nimen
  return { ...tx, message: card || !message ? null : message }
}

export const looksLikeSPankki = (lines: string[]) =>
  lines.some((l) => BOOKING.test(l.trim())) && lines.some((l) => START.test(l.trim()))

export function parseSPankki(lines: string[]): Statement {
  const transactions: BankTransaction[] = []
  let opening: Balance | null = null
  let closing: Balance | null = null
  let bookedOn: string | null = null
  let draft: Draft | null = null
  let expected: number | null = null // seuraava järjestysnumero, kun edellinen tiedetään

  const close = () => {
    if (draft) transactions.push(finish(draft))
    draft = null
  }

  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (!line) continue
    if (line === PAGE_BREAK) {
      if (draft) draft.newPage = true
      continue
    }

    const booking = line.match(BOOKING)
    const balance = line.match(BALANCE)
    if (balance) {
      const found = { date: isoDate(balance[1], balance[2], balance[3]), amount: toAmount(balance[4], balance[5]) }
      // Ensimmäinen saldo on alkusaldo, viimeinen sitä uudempi loppusaldo
      if (!opening) opening = found
      else if (found.date > opening.date) closing = found
    }
    if (booking) {
      close()
      bookedOn = isoDate(booking[1], booking[2], booking[3])
      continue
    }
    if (balance) {
      close()
      continue
    }

    const start = line.match(START)
    const tail: ReturnType<typeof splitTail> = start ? splitTail(start[4], expected) : null
    if (start && tail && bookedOn) {
      close()
      expected = tail.number + 1
      const tx: BankTransaction = {
        bookedOn,
        paidOn: paidDate(start[2], start[3], bookedOn),
        amount: tail.amount,
        counterparty: tail.counterparty,
        message: null,
        type: null,
        archiveId: start[1],
        bank: 'spankki',
      }
      draft = { tx, details: [], card: false, skipNext: false, newPage: false }
      continue
    }

    if (!draft) continue
    // Uuden sivun alussa on otsakkeita: tapahtuma jatkuu vain tapahtumalajin tai korttirivin kohdalta
    if (draft.newPage) {
      if (!(CARD.test(line) || (draft.tx.type === null && TYPE.test(line)))) continue
      draft.newPage = false
    }
    if (draft.skipNext) draft.skipNext = false
    else if (SKIP_WITH_VALUE.has(line)) draft.skipNext = true
    else if (draft.tx.type === null && TYPE.test(line)) draft.tx.type = line.match(TYPE)![1]
    else if (CARD.test(line)) draft.card = true
    else if (!/^[\d ]+$/.test(line)) draft.details.push(line) // pelkät numerot ovat viitteitä
  }
  close()

  return { transactions, opening, closing }
}

/**
 * Täsmääkö alkusaldo + tapahtumat loppusaldoon? null = otteelta ei löytynyt molempia saldoja.
 * Lasketaan sentteinä pyöristysvirheiden välttämiseksi.
 */
export function reconciles({ transactions, opening, closing }: Statement): boolean | null {
  if (!opening || !closing) return null
  const cents = (n: number) => Math.round(n * 100)
  const sum = transactions.reduce((s, t) => s + cents(t.amount), cents(opening.amount))
  return sum === cents(closing.amount)
}
