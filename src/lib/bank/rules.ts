import type { SavedRule, SavedTransaction } from './bankData'
import { matchingRule, normalize } from './categorize'

/** Ehdotettu hakusana: saajan nimi, jota käyttäjä voi lyhentää ("ABC KEMPELE" → "ABC") */
export const defaultKeyword = (tx: Pick<SavedTransaction, 'counterparty'>) => normalize(tx.counterparty)

/** Kelpaako hakusana säännöksi tälle tapahtumalle? */
export function keywordFits(keyword: string, tx: Pick<SavedTransaction, 'counterparty' | 'message'>) {
  return normalize(keyword).length >= 2 && matchingRule(tx, [{ keyword }]) !== null
}

/**
 * Tapahtumat, joihin uusi sääntö pätee. Käsin muuhun kategoriaan korjatut jätetään rauhaan. Jos niihin osuu myös tarkempi (pidempi) vanha sääntö,
 * se voittaa, samoin kuin uutta tiliotetta tuotaessa.
 */
export function transactionsForRule(
  transactions: readonly SavedTransaction[],
  rules: readonly Pick<SavedRule, 'keyword'>[],
  keyword: string,
  categoryId: string,
): SavedTransaction[] {
  const added = { keyword }
  // Saman hakusanan vanha sääntö korvautuu uudella
  const others = rules.filter((r) => normalize(r.keyword) !== normalize(keyword))
  return transactions.filter(
    (t) => !(t.manual && t.categoryId !== categoryId) && matchingRule(t, [added, ...others]) === added,
  )
}
