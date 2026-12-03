/*
 * Täyttää kehityskannan keksityllä tiliaineistolla testikäyttäjän tilille.
 *
 *   npm run seed:dev              lisää puuttuvat tapahtumat
 *   npm run seed:dev -- --reset   poistaa ensin testikäyttäjän tiliotteet ja säännöt
 */

import { createClient } from '@supabase/supabase-js'
import { categorize } from '../../src/lib/bank/categorize.ts'
import { generateTransactions, LATEST_FROM, type DevTransaction } from './generate.ts'
import { assertDevTarget } from './target.ts'

function must<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

async function main() {
  const url = assertDevTarget(process.env.VITE_SUPABASE_URL)
  const { VITE_SUPABASE_ANON_KEY: key, DEV_EMAIL: email, DEV_PASSWORD: password } = process.env
  if (!key || !email || !password) {
    throw new Error('Tiedostosta .env.devkanta.local puuttuu avain, DEV_EMAIL tai DEV_PASSWORD.')
  }

  // Kirjaudutaan tavallisena käyttäjänä, joten rivitason suojaus rajaa kaiken testikäyttäjään
  const supabase = createClient(url, key, { auth: { persistSession: false } })
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`Kirjautuminen epäonnistui: ${error.message}`)

  if (process.argv.includes('--reset')) {
    // Tapahtumat poistuvat tiliotteen mukana (cascade)
    must(await supabase.from('bank_imports').delete().not('id', 'is', null))
    must(await supabase.from('category_rules').delete().not('id', 'is', null))
    must(await supabase.from('weekly_reports').delete().not('id', 'is', null))
    console.log('Testikäyttäjän vanhat tiliotteet, säännöt ja raportit poistettu.')
  }

  const categories = must(await supabase.from('spending_categories').select('id, name')) as {
    id: string
    name: string
  }[]
  const ids = new Map(categories.map((c) => [c.name, c.id]))
  if (ids.size === 0) throw new Error('Menokategoriat puuttuvat. Onko kaikki migraatiot ajettu?')

  const toRow = (t: DevTransaction) => {
    const { category, source } = categorize(t)
    const categoryId = category === null ? null : (ids.get(category) ?? null)
    return {
      archive_id: t.archiveId,
      booked_on: t.bookedOn,
      paid_on: t.paidOn,
      amount: t.amount,
      counterparty: t.counterparty,
      message: t.message,
      tx_type: t.type,
      category_id: categoryId,
      category_source: categoryId === null ? null : source,
    }
  }

  const all = generateTransactions()
  const statements = [
    { label: 'Historia', rows: all.filter((t) => t.paidOn < LATEST_FROM) },
    { label: 'Uusin viikko', rows: all.filter((t) => t.paidOn >= LATEST_FROM) },
  ]
  for (const { label, rows } of statements) {
    const result = must(
      await supabase.rpc('import_bank_transactions', { p_bank: 'spankki', p_rows: rows.map(toRow) }),
    ) as { added: number; skipped: number }
    console.log(`${label}: lisätty ${result.added}, ohitettu ${result.skipped}`)
  }
  const open = all.filter((t) => categorize(t).category === null).length
  console.log(`Valmis. Luokittelematta ${open}/${all.length} tapahtumaa.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
