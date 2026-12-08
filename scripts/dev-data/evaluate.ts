/*
 * Mittaa viimeisimmän agenttiajon tuloksen kehityskannasta.
 *
 *   npm run evaluate              näyttää tuloksen
 *   npm run evaluate -- --save    lisää tulosrivin tiedostoon muistiinpanot/arviointi.md
 */

import { appendFileSync, mkdirSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { generateTransactions } from './generate.ts'
import { score, tableRow } from './score.ts'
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
  const supabase = createClient(url, key, { auth: { persistSession: false } })
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`Kirjautuminen epäonnistui: ${error.message}`)

  const rows = must(
    await supabase.from('bank_transactions').select('archive_id, category_source, spending_categories (name)'),
  ) as unknown as { archive_id: string; category_source: string | null; spending_categories: { name: string } | null }[]
  const reports = must(
    await supabase.from('weekly_reports').select('body').order('covered_until', { ascending: false }).limit(1),
  ) as { body: string }[]

  const result = score(
    generateTransactions(),
    rows.map((r) => ({ archiveId: r.archive_id, category: r.spending_categories?.name ?? null, source: r.category_source })),
    reports[0]?.body ?? null,
  )

  console.log(`Luokittelija oikein:        ${result.correct}/${result.classified}`)
  console.log(`Väärin:                     ${result.wrong.length}`)
  for (const line of result.wrong) console.log(`  - ${line}`)
  console.log(`Jäi auki, vaikka pääteltävä: ${result.missed.length}`)
  for (const line of result.missed) console.log(`  - ${line}`)
  console.log(`Jätetty oikein auki:        ${result.leftOpen}`)
  console.log(`Jo luokiteltujen muutoksia: ${result.overwritten}`)
  console.log(
    result.anomalies
      ? `Poikkeamat raportissa:      ${result.anomalies.found}/${result.anomalies.expected} ${result.anomalies.missing.join(', ')}`
      : 'Raporttia ei ole.',
  )
  console.log(result.passed ? 'LÄPI' : 'EI LÄPI')

  if (process.argv.includes('--save')) {
    // Ilman raporttia ajo on kesken tai tekemättä. Väärät kirjoitukset kirjataan silti aina.
    if (result.anomalies === null && result.wrong.length === 0 && result.overwritten === 0) {
      console.log('Ei tallennettu: raporttia ei ole. Aja "Tee viikkoraportti" tai odota, että ajo valmistuu.')
      return
    }
    const date = new Date().toISOString().slice(0, 10)
    // Kansio on vain omalla koneella (ei versionhallinnassa)
    mkdirSync(new URL('../../muistiinpanot/', import.meta.url), { recursive: true })
    appendFileSync(new URL('../../muistiinpanot/arviointi.md', import.meta.url), `${tableRow(date, result)}\n`)
    console.log('Tulosrivi lisätty tiedostoon muistiinpanot/arviointi.md.')
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
