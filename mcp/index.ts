/*
 * Ostostenseurannan MCP-palvelin (stdio). Claude Code käynnistää tämän .mcp.json-tiedoston mukaan.
 * stdout on varattu protokollalle: lokiviestit vain console.error-kutsulla.
 */

import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { connectBank } from './connect'
import { ToolError } from './errors'
import { createServer } from './server'
import { chooseSettings, type Env } from './settings'

/** Lukee asetustiedoston projektin juuresta; null, jos sitä ei ole */
function envFile(name: string): Env | null {
  const path = new URL(`../${name}`, import.meta.url)
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : null
}

function connect(): ReturnType<typeof connectBank> & { write: boolean } {
  try {
    const settings = chooseSettings(envFile('.env.tuotanto.local'), envFile('.env.devkanta.local'))
    const tila = settings.write ? 'kirjoitustila' : settings.reader ? 'vain luku (lukijatili)' : 'vain luku'
    console.error(`Ostostenseuranta: käytössä ${settings.target}, ${tila}`)
    if (!settings.write && !settings.reader) {
      console.error('Tietokanta ei rajaa tätä tiliä. Lisää LUKIJA_EMAIL ja LUKIJA_PASSWORD, ks. migraatio mcp_reader.')
    }
    return { ...connectBank(settings), write: settings.write }
  } catch (error) {
    // Palvelin käynnistyy silti, jotta syy näkyy työkalun vastauksessa
    console.error(error)
    // Asetusvirheiden viestit ovat omia (settings.ts), eikä niissä ole salaisuuksia
    const fail = () => Promise.reject(new ToolError('asetukset', error instanceof Error ? error.message : String(error)))
    return { write: false, load: fail, loadShopping: fail, plans: { saveDraft: fail }, store: { categorize: fail, revert: fail, runs: fail }, reports: { latest: fail, save: fail } }
  }
}

const { load, loadShopping, plans, store, reports, write } = connect()
// Yksi tunniste koko palvelinprosessille: saman session muutokset voi perua yhdellä kertaa
const runId = randomUUID()
serveStdio(() => createServer({ load, loadShopping, plans, store, reports, runId, write }))
