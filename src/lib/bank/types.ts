/** Pankista riippumaton tilitapahtuma. Päivämäärät muodossa "2026-11-30", kuten muualla sovelluksessa. */
export type BankTransaction = {
  bookedOn: string // kirjauspäivä
  paidOn: string // maksupäivä (korttiostossa ostopäivä)
  amount: number // negatiivinen = meno
  counterparty: string
  message: string | null
  type: string | null // pankin tapahtumalaji, esim. "KORTTIOSTO"
  archiveId: string // päällekkäisten tuontien tunnistukseen
  bank: 'spankki'
}

export type Balance = { date: string; amount: number }

export type Statement = {
  transactions: BankTransaction[]
  opening: Balance | null
  closing: Balance | null
}
