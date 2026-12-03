/*
 * Ostostenseurannan MCP-palvelin (stdio). Claude Code käynnistää tämän .mcp.json-tiedoston mukaan.
 * stdout on varattu protokollalle: lokiviestit vain console.error-kutsulla.
 */

import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { connectBank } from './connect'
import { createServer } from './server'

function connect(): ReturnType<typeof connectBank> {
  try {
    process.loadEnvFile(fileURLToPath(new URL('../.env.devkanta.local', import.meta.url)))
    return connectBank(process.env)
  } catch (error) {
    // Palvelin käynnistyy silti, jotta syy näkyy työkalun vastauksessa
    console.error(error)
    const fail = () => Promise.reject(error)
    return { load: fail, store: { categorize: fail, revert: fail, runs: fail }, reports: { latest: fail, save: fail } }
  }
}

const { load, store, reports } = connect()
// Yksi tunniste koko palvelinprosessille: saman session muutokset voi perua yhdellä kertaa
const runId = randomUUID()
serveStdio(() => createServer({ load, store, reports, runId }))
